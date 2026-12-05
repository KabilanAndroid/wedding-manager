import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { ArrowLeft, ChevronLeft, ChevronRight, Loader2, Pencil, Trash2 } from 'lucide-react';
import AddHeadercomponent from '../components/AddHeadercomponent';
import AddFieldcomponent from '../components/AddFieldcomponent';
import { useCloudinary } from '../../hooks/useCloudinary';
import { api, toApiError } from '../../api/API';
import { useAdminAuth } from '../context/AdminAuthContext';

// Rows per page in the table
const PageSize = 5;

// One parent category for the dropdown (from GET /admin/getcategories)
type CategoryOption = { id: number; name: string };

// One row from GET /admin/getsubcategories
type SubCategory = {
  id: number;
  name: string;
  categoryId: number;
  categoryName: string;
  description: string | null;
  price: string | number; // MySQL DECIMAL arrives as a string, e.g. "1500.00"
  image: string | null;
  status: 'active' | 'inactive';
};

const emptyForm = { name: '', category: 0, description: '', active: true, image: '', price: 0 };

const rupees = (value: string | number) =>
  `₹${Number(value).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;

/** Sub-categories (e.g. "DJ" under "Entertainment"). */
function AdminSubCategoryPage() {
  const [openpopUp, setOpenPopUp] = useState<boolean>(false);
  const [editId, setEditId] = useState<number | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [categories, setCategories] = useState<CategoryOption[]>([]);
  const [error, setError] = useState('');
  const { upload, uploading } = useCloudinary();
  const [toast, setToast] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [saving, setSaving] = useState(false);

  // Send the admin token with every admin-only request
  const { token } = useAdminAuth();
  const authHeader = { headers: { Authorization: `Bearer ${token}` } };

  // hide the toast 3 seconds after it appears
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 3000);
    return () => clearTimeout(timer);
  }, [toast]);

  // Parent categories for the "Category" dropdown
  useEffect(() => {
    api
      .get('/admin/getcategories', { params: { page: 1, limit: 50 } })
      .then(({ data }) => setCategories(data.getCategories ?? []))
      .catch(() => setError('Could not load categories.'));
  }, []);

  //======================READ: Get Sub-Categories (paginated)=======================//
  const [subCategories, setSubCategories] = useState<SubCategory[]>([]);
  const [page, setPage] = useState(1);     // page being shown
  const [total, setTotal] = useState(0);   // all sub-categories on the server
  const [loadingList, setLoadingList] = useState(false);
  const [activeCategory, setActiveCategory] = useState(0); // category tab; 0 = All
  const totalPages = Math.max(Math.ceil(total / PageSize), 1);

  // Load one page (of the selected category, cheapest first) and replace the rows in the table
  const loadSubCategories = useCallback(
    async (pageToLoad: number) => {
      setLoadingList(true);
      try {
        const { data } = await api.get('/admin/getsubcategories', {
          params: { page: pageToLoad, limit: PageSize, ...(activeCategory ? { categoryId: activeCategory } : {}) },
          headers: { Authorization: `Bearer ${token}` },
        });
        const rows: SubCategory[] = data.subCategories ?? [];
        // last item on a page was deleted → go back one page
        if (rows.length === 0 && pageToLoad > 1) {
          setPage(pageToLoad - 1);
          return;
        }
        setSubCategories(rows);
        setTotal(data.total ?? 0);
      } catch (err) {
        setToast({ type: 'error', text: toApiError(err).message || 'Could not load sub-categories.' });
      } finally {
        setLoadingList(false);
      }
    },
    [token, activeCategory]
  );

  // load again whenever the page or the category tab changes (and once on open)
  useEffect(() => {
    loadSubCategories(page);
  }, [page, loadSubCategories]);

  // Switch tab → start again from page 1 of that category
  function showCategory(categoryId: number) {
    if (categoryId === activeCategory && page === 1) {
      loadSubCategories(1); // already there → just refresh
      return;
    }
    setActiveCategory(categoryId);
    setPage(1);
  }

  //======================== Open / close the form ===========================//
  function openAdd() {
    setEditId(null);
    setForm(emptyForm);
    setError('');
    setOpenPopUp(true);
  }

  // EDIT: open the same form, filled with this row's values
  function openEdit(row: SubCategory) {
    setEditId(row.id);
    setForm({
      name: row.name,
      category: row.categoryId,
      description: row.description ?? '',
      active: row.status === 'active',
      image: row.image ?? '',
      price: Number(row.price) || 0,
    });
    // the parent may be inactive (not in the dropdown list) → add it so it still shows
    setCategories((list) =>
      list.some((c) => c.id === row.categoryId) ? list : [...list, { id: row.categoryId, name: row.categoryName }]
    );
    setError('');
    setOpenPopUp(true);
  }

  function closeForm() {
    setOpenPopUp(false);
    setEditId(null);
    setForm(emptyForm);
    setError('');
  }

  //========================IMAGE===============================//
  async function handleImageUpload(file: File) {
    setError('');
    const result = await upload(file, { folder: 'Events/SubCategory' });
    if (result) setForm((f) => ({ ...f, image: result.secure_url }));
    else setError('Image upload failed. Please try again.');
  }

  //=======================CREATE / UPDATE: Form Submit===========================//
  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!form.name.trim()) return setError('Name is required.');
    if (!form.category) return setError('Please choose a category.');
    if (form.price < 0) return setError('Price cannot be negative.');

    const body = {
      name: form.name.trim(),
      categoryId: form.category,
      description: form.description.trim(),
      price: form.price,
      image: form.image,
      status: form.active ? 'active' : 'inactive',
    };

    setError('');
    setSaving(true);
    try {
      if (editId === null) {
        await api.post('/admin/addsubcategory', body, authHeader);
        setToast({ type: 'success', text: 'Sub-category added successfully.' });
        // show the tab of the category it was added to (stay on "All" if that is open)
        showCategory(activeCategory === 0 ? 0 : body.categoryId);
      } else {
        await api.post(`/admin/updatesubcategory/${editId}`, body, authHeader);
        setToast({ type: 'success', text: 'Sub-category updated successfully.' });
        loadSubCategories(page);
      }
      closeForm();
    } catch (err) {
      // show the server's real message (e.g. "Sub-category already exists in this category")
      setError(toApiError(err).message || 'Something went wrong. Please try again.');
    } finally {
      setSaving(false);
    }
  }

  //=======================DELETE===========================//
  async function handleDelete(row: SubCategory) {
    if (!window.confirm(`Delete "${row.name}"? This cannot be undone.`)) return;
    try {
      const { data } = await api.post(`/admin/deletesubcategory/${row.id}`, {}, authHeader);
      setToast({ type: 'success', text: data.message || 'Sub-category deleted successfully.' });
      loadSubCategories(page);
    } catch (err) {
      setToast({ type: 'error', text: toApiError(err).message || 'Could not delete sub-category.' });
    }
  }

  return (
    <main className="container-page py-10">
      <AddHeadercomponent title="Sub Categories" buttonText="Add sub-category" onButtonClick={openAdd} />

      {/* success / error message, hides after 3 seconds */}
      {toast && (
        <p
          role="status"
          className={`fixed top-5 right-5 z-50 rounded-lg px-4 py-2.5 text-sm font-semibold text-white shadow-lg ${
            toast.type === 'success' ? 'bg-green-600' : 'bg-red-600'
          }`}
        >
          {toast.text}
        </p>
      )}

      {/* ============================ ADD / EDIT FORM ============================ */}
      {openpopUp && (
        <>
          <button
            className="mb-3 flex cursor-pointer items-center gap-2 text-xs font-medium text-ink underline"
            type="button"
            onClick={closeForm}
          >
            <ArrowLeft size={14} /> Back to sub-categories
          </button>
          <h1 className="mb-3 text-xl font-semibold text-maroon-900">
            {editId === null ? 'Add Sub-Category' : 'Edit Sub-Category'}
          </h1>

          <form onSubmit={handleSubmit} className="w-full max-w-lg rounded-xl border border-line bg-white p-5 shadow-sm">
            {error && (
              <p role="alert" className="mb-4 rounded-lg bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
                {error}
              </p>
            )}

            {/* name */}
            <AddFieldcomponent
              label="Name"
              autoFocus
              value={form.name}
              onChange={(name) => setForm({ ...form, name })}
              placeholder="e.g. DJ"
            />

            {/* category + price side by side (stacked on phones) */}
            <div className="grid gap-x-3 sm:grid-cols-2">
              {/* category (stores the parent category id) */}
              <label className="mb-4 block">
                <span className="mb-1 block text-xs font-semibold text-ink">Category</span>
                <select
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: Number(e.target.value) })}
                  className="w-full rounded-lg border border-line bg-white px-3.5 py-2.5 text-sm text-ink outline-none focus:border-maroon-900"
                >
                  <option value={0} disabled>Select category</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </label>

              {/* price */}
              <AddFieldcomponent
                label="Price (₹)"
                type="number"
                value={String(form.price)}
                onChange={(price) => setForm({ ...form, price: Number(price) || 0 })}
                placeholder="e.g. 15000"
              />
            </div>

            {/* description */}
            <AddFieldcomponent
              label="Description"
              rows={2}
              value={form.description}
              onChange={(description) => setForm({ ...form, description })}
              placeholder="Short description shown to customers"
            />

            {/* image + small preview on the same row */}
            <div className="flex items-start gap-3">
              <div className="min-w-0 flex-1">
                <AddFieldcomponent
                  label="Image"
                  type="file"
                  accept="image/*"
                  hint={editId === null ? 'Max 10 MB.' : 'Pick a file only to replace the image.'}
                  onFileChange={(file) => file && handleImageUpload(file)}
                />
              </div>
              {form.image && (
                <img
                  src={form.image}
                  alt="Sub-category preview"
                  className="mt-5 h-11 w-11 shrink-0 rounded-lg object-cover"
                />
              )}
            </div>

            {/* active */}
            <label className="mb-4 flex items-center gap-2 text-sm text-ink">
              <input
                type="checkbox"
                checked={form.active}
                onChange={(e) => setForm({ ...form, active: e.target.checked })}
              />
              Active (visible on the customer site)
            </label>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={closeForm}
                className="cursor-pointer rounded-lg border border-line px-3.5 py-2 text-xs font-bold text-maroon-900 hover:bg-gold-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={uploading || saving}
                className="cursor-pointer rounded-lg bg-maroon-900 px-3.5 py-2 text-xs font-bold text-white hover:opacity-90 disabled:opacity-60"
              >
                {uploading
                  ? 'Uploading image...'
                  : saving
                    ? 'Saving...'
                    : editId === null
                      ? 'Add sub-category'
                      : 'Save changes'}
              </button>
            </div>
          </form>
        </>
      )}

      {/* ============================ TABLE + PAGINATION ============================ */}
      {/* Category tabs: All | Snacks | DJ And Events | ... */}
      {!openpopUp && (
        <div className="mb-4 flex gap-2 overflow-x-auto pb-1" role="tablist" aria-label="Filter by category">
          {[{ id: 0, name: 'All' }, ...categories].map((c) => (
            <button
              key={c.id}
              type="button"
              role="tab"
              aria-selected={activeCategory === c.id}
              onClick={() => showCategory(c.id)}
              className={`shrink-0 cursor-pointer rounded-full px-4 py-1.5 text-xs font-semibold whitespace-nowrap transition ${
                activeCategory === c.id
                  ? 'bg-maroon-900 text-white shadow-sm'
                  : 'border border-line bg-white text-maroon-900 hover:bg-gold-50'
              }`}
            >
              {c.name}
            </button>
          ))}
        </div>
      )}

      {!openpopUp && (
        <div className="overflow-x-auto rounded-xl border border-line bg-white shadow-sm">
          <table className="w-full text-left text-sm">
            <thead className="bg-gold-50 text-xs font-semibold uppercase text-maroon-900">
              <tr>
                <th className="px-4 py-3">S.no</th>
                <th className="px-4 py-3">Image</th>
                <th className="px-4 py-3">Name</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Price</th>
                <th className="px-4 py-3">Description</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Action</th>
              </tr>
            </thead>
            <tbody>
              {subCategories.map((row, index) => (
                <tr key={row.id} className="border-t border-line text-ink">
                  <td className="px-4 py-3">{(page - 1) * PageSize + index + 1}</td>
                  <td className="px-4 py-3">
                    {row.image ? (
                      <img src={row.image} alt={row.name} className="h-10 w-10 rounded-lg object-cover" />
                    ) : (
                      <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-gold-50 text-xs text-muted">
                        —
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3 font-semibold">{row.name}</td>
                  <td className="px-4 py-3">{row.categoryName}</td>
                  <td className="px-4 py-3 whitespace-nowrap">{rupees(row.price)}</td>
                  <td className="max-w-xs px-4 py-3 text-muted">{row.description}</td>
                  <td className="px-4 py-3">
                    <span
                      className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                        row.status === 'active' ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-700'
                      }`}
                    >
                      {row.status === 'active' ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => openEdit(row)}
                        aria-label={`Edit ${row.name}`}
                        className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-line px-2.5 py-1.5 text-xs font-semibold text-maroon-900 hover:bg-gold-50"
                      >
                        <Pencil size={13} /> Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(row)}
                        aria-label={`Delete ${row.name}`}
                        className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-red-200 px-2.5 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50"
                      >
                        <Trash2 size={13} /> Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {subCategories.length === 0 && !loadingList && (
                <tr>
                  <td colSpan={8} className="px-4 py-8 text-center text-sm text-muted">
                    {activeCategory
                      ? 'No sub-categories in this category yet.'
                      : 'No sub-categories yet. Click "Add sub-category" to create one.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>

          {/* Pagination: "Showing 1–5 of 8"  ‹ Prev  1 2  Next › */}
          {total > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-4 py-3 text-xs text-muted">
              <span className="flex items-center gap-2">
                {loadingList && <Loader2 size={14} className="animate-spin" aria-hidden="true" />}
                Showing {(page - 1) * PageSize + 1}–{Math.min(page * PageSize, total)} of {total}
              </span>

              <nav className="flex items-center gap-1" aria-label="Sub-categories pages">
                <button
                  type="button"
                  onClick={() => setPage(page - 1)}
                  disabled={page === 1 || loadingList}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-line px-2.5 py-1.5 font-semibold text-maroon-900 hover:bg-gold-50 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <ChevronLeft size={14} aria-hidden="true" /> Prev
                </button>

                {Array.from({ length: totalPages }, (_, i) => i + 1).map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setPage(n)}
                    disabled={loadingList}
                    aria-current={n === page ? 'page' : undefined}
                    className={`min-w-8 cursor-pointer rounded-lg px-2.5 py-1.5 font-semibold ${
                      n === page ? 'bg-maroon-900 text-white' : 'border border-line text-maroon-900 hover:bg-gold-50'
                    }`}
                  >
                    {n}
                  </button>
                ))}

                <button
                  type="button"
                  onClick={() => setPage(page + 1)}
                  disabled={page >= totalPages || loadingList}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-line px-2.5 py-1.5 font-semibold text-maroon-900 hover:bg-gold-50 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Next <ChevronRight size={14} aria-hidden="true" />
                </button>
              </nav>
            </div>
          )}
        </div>
      )}
    </main>
  );
}

export default AdminSubCategoryPage;
