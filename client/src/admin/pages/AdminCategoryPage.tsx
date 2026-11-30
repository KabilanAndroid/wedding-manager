import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { ArrowLeft, ChevronLeft, ChevronRight, Loader2, Pencil, Trash2 } from 'lucide-react';
import AddHeadercomponent from '../components/AddHeadercomponent';
import AddFieldcomponent from '../components/AddFieldcomponent';
import { useCloudinary } from "../../hooks/useCloudinary";
import { api, toApiError } from '../../api/API';
import { useAdminAuth } from '../context/AdminAuthContext';

// Static sample data for the table (no API call). Replace with real data later.
// const staticCategories = [
//   { id: 1, name: 'DJ', description: 'Music and sound setup for sangeet and reception', status: 'active', image: '' },
//   { id: 2, name: 'Decoration', description: 'Stage, mandap and flower decoration', status: 'active', image: '' },
//   { id: 3, name: 'Catering', description: 'Veg and non-veg wedding food service', status: 'active', image: '' },
//   { id: 4, name: 'Photography', description: 'Candid photos and wedding videos', status: 'inactive', image: '' },
//   { id: 5, name: 'Mehendi', description: 'Bridal and guest mehendi artists', status: 'active', image: '' },
// ];

// How many categories to show on each page
const PageSize = 5;

// One row from GET /admin/getcategories
type Category = {
  id: number;
  name: string;
  description: string | null;
  image: string | null;
  status: 'active' | 'inactive';
};

function AdminCategoryAddPage() {
  //const [form, setForm] = useState({ name: '', description: '', active: true });
  const [form, setForm] = useState({ name: '', description: '', active: true, image: '' })
  const [error, setError] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);

  
  const { token } = useAdminAuth();
  const authHeader = { headers: { Authorization: `Bearer ${token}` } };

  const { upload, uploading } = useCloudinary();
  const [imageUrl, setImageUrl] = useState('');
  const [toast, setToast] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // hide the toast 3 seconds after it appears
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 3000);
    return () => clearTimeout(timer);   // restarts the 3 seconds if a new toast arrives
  }, [toast]);

  //========================IMAGE===============================//
  async function handleImageUpload(file: File) {
    setError('');

    const result = await upload(file, {
      folder: 'Events/Category',
    });

    if (result) {
      setImageUrl(result.secure_url);
    } else {
      setError('Image upload failed. Please try again.');
    }
  }

  //=======================Form Submit===========================//
  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (form.name.trim().length == 0) {
      setError("Name is Required.");
      return;
    }
    setError('');
    const body = {
      name: form.name.trim(),
      description: form.description.trim(),
      status: form.active ? 'active' : 'inactive',
      image: imageUrl,
    };
    try {
      if (editingId === null) {
        const { data } = await api.post('/admin/addcategories', body);
        setToast({ type: 'success', text: data.message || 'Category added successfully' });
      } else {
        const { data } = await api.post(`/admin/updatecategories/${editingId}`, body, authHeader);
        setToast({ type: 'success', text: data.message || 'Category updated successfully' });
      }
      closeAdd();
      GetCategoryList();
    } catch (err) {
      setToast({
        type: 'error',
        text: toApiError(err).message || (editingId === null ? 'Could not add category.' : 'Could not update category.'),
      });
    }
  }

  //=======================Delete Category===========================//
  async function handleDelete(category: Category) {
    if (!window.confirm(`Delete "${category.name}"? This cannot be undone.`)) return;
    try {
      const { data } = await api.post(`/admin/deletecategories/${category.id}`, {}, authHeader);
      setToast({ type: 'success', text: data.message || 'Category deleted successfully' });
      GetCategoryList();
    } catch (err) {
      setToast({ type: 'error', text: toApiError(err).message || 'Could not delete category.' });
    }
  }

  //======================Get Categories (paginated)=======================//
  const [readCategories, setReadCategories] = useState<Category[]>([]);
  const [page, setPage] = useState(1);            // page being shown
  const [total, setTotal] = useState(0);          // all categories on the server
  const [loadingList, setLoadingList] = useState(false);
  const totalPages = Math.max(Math.ceil(total / PageSize), 1);

  // Load one page and replace the rows in the table
  const loadCategories = useCallback(async (pageToLoad: number) => {
    setLoadingList(true);
    try {
      const { data } = await api.get('/admin/getcategories', {
        params: { page: pageToLoad, limit: PageSize },
      });
      const rows: Category[] = data.getCategories ?? [];
      // last item on a page was deleted → go back one page
      if (rows.length === 0 && pageToLoad > 1) {
        setPage(pageToLoad - 1);
        return;
      }
      setReadCategories(rows);
      setTotal(data.total ?? 0);
    } catch (err) {
      setToast({ type: 'error', text: toApiError(err).message || 'Could not read category.' });
    } finally {
      setLoadingList(false);
    }
  }, []);

  // reload the current page (used after add / edit / delete)
  function GetCategoryList() {
    loadCategories(page);
  }

  // load again whenever the page number changes (and once on open)
  useEffect(() => {
    loadCategories(page);
  }, [page, loadCategories]);



  //==========================open add pop up=======================================

  function openAdd() {
    setEditingId(null);
    setModalOpen(true);
  }

  // open the same form, filled with this category's values
  function openEdit(category: Category) {
    setEditingId(category.id);
    setForm({
      name: category.name,
      description: category.description ?? '',
      active: category.status === 'active',
      image: category.image ?? '',
    });
    setImageUrl(category.image ?? '');   // keep the old image unless a new one is chosen
    setSelectedFile(null);
    setError('');
    setModalOpen(true);
  }

  function closeAdd() {
    setModalOpen(false);
    setEditingId(null);
    setForm({ name: '', description: '', active: true, image: '' });
    setSelectedFile(null);
    setImageUrl('');
    setError('');
  }

  return (
    <main className="container-page py-10">
      <AddHeadercomponent title="Categories" buttonText="Add category" onButtonClick={openAdd} />
      {modalOpen && (
        <>
          <button
            type="button"
            onClick={closeAdd}
            className="mb-4 inline-flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-maroon-900 hover:underline"
          >
            <ArrowLeft size={14} /> Back to categories
          </button>

          <h1 className="mb-1 text-2xl font-semibold text-maroon-900">
            {editingId === null ? 'Add category' : 'Edit category'}
          </h1>
          <p className="mb-6 text-sm text-muted">
            {editingId === null
              ? 'Create a new service category like DJ or Decoration.'
              : 'Change the details of this category.'}
          </p>

          <form
            onSubmit={handleSubmit}
            className="w-full max-w-xl rounded-xl border border-line bg-white p-6 shadow-sm"
          >
            {error && (
              <p role="alert" className="mb-4 rounded-lg bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
                {error}
              </p>
            )}

            <AddFieldcomponent
              label="Name"
              autoFocus
              value={form.name}
              onChange={(name) => setForm({ ...form, name })}
              placeholder="e.g. DJ"
            />

            <AddFieldcomponent
              label="Description"
              rows={4}
              value={form.description}
              onChange={(description) => setForm({ ...form, description })}
              placeholder="Short description shown to customers"
            />

            <label className="mb-4 block">
              <span className="mb-1 block text-xs font-semibold text-ink">
                Category image
              </span>
              <input
                type="file"
                accept="image/*"
                onChange={(e) => {
                  const file = e.target.files?.[0] ?? null;
                  setSelectedFile(file);
                  setImageUrl('');
                  if (file) {
                    handleImageUpload(file);
                  }
                }}
              />
              <span className="mt-1 block text-xs text-muted">
                Maximum file size: 10 MB.
              </span>
            </label>

            {selectedFile && (
              <p className="mb-3 text-xs text-ink">
                Selected: {selectedFile.name}
              </p>
            )}

            {imageUrl && (
              <img
                src={imageUrl}
                alt="Category preview"
                className="mb-4 h-20 w-20 rounded-lg object-cover"
              />
            )}

            <label className="mb-6 flex items-center gap-2 text-sm text-ink">
              <input
                type="checkbox"
                checked={form.active}
                onChange={(e) => { setForm({ ...form, active: e.target.checked }) }}
              />
              Active (visible on the customer site)
            </label>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={closeAdd}
                className="cursor-pointer rounded-lg border border-line px-3.5 py-2 text-xs font-bold text-maroon-900 hover:bg-gold-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={uploading}
                className="cursor-pointer rounded-lg bg-maroon-900 px-3.5 py-2 text-xs font-bold text-white hover:opacity-90 disabled:opacity-60"
              >
                {uploading ? 'Uploading image...' : editingId === null ? 'Add category' : 'Save changes'}
              </button>
            </div>
          </form>
        </>
      )}


      {/* //=======================Category Table Show=============================// */}
      {!modalOpen && (
        <div className="overflow-x-auto rounded-xl border border-line bg-white shadow-sm">
          <table className="w-full text-left text-sm">
            <thead className="bg-gold-50 text-xs font-semibold uppercase text-maroon-900">
              <tr>
                <th className="px-4 py-3">S.no</th>
                <th className="px-4 py-3">Image</th>
                <th className="px-4 py-3">Name</th>
                <th className="px-4 py-3">Description</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Action</th>
              </tr>
            </thead>
            <tbody>
              {readCategories.map((category, index) => (
                <tr key={category.id} className="border-t border-line text-ink">
                  <td className="px-4 py-3">{(page - 1) * PageSize + index + 1}</td>
                  <td className="px-4 py-3">
                    {category.image ? (
                      <img
                        src={category.image}
                        alt={category.name}
                        className="h-10 w-10 rounded-lg object-cover"
                      />
                    ) : (
                      <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-gold-50 text-xs text-muted">
                        —
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3 font-semibold">{category.name}</td>
                  <td className="px-4 py-3 text-muted">{category.description}</td>
                  <td className="px-4 py-3">
                    <span
                      className={`rounded-full px-2.5 py-1 text-xs font-semibold ${category.status === 'active'
                        ? 'bg-green-50 text-green-700'
                        : 'bg-red-50 text-red-700'
                        }`}
                    >
                      {category.status === 'active' ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => openEdit(category)}
                        aria-label={`Edit ${category.name}`}
                        className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-line px-2.5 py-1.5 text-xs font-semibold text-maroon-900 hover:bg-gold-50"
                      >
                        <Pencil size={13} /> Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(category)}
                        aria-label={`Delete ${category.name}`}
                        className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-red-200 px-2.5 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50"
                      >
                        <Trash2 size={13} /> Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {readCategories.length === 0 && !loadingList && (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-sm text-muted">
                    No categories yet. Click "Add category" to create one.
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

              <nav className="flex items-center gap-1" aria-label="Categories pages">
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
                    className={`min-w-8 cursor-pointer rounded-lg px-2.5 py-1.5 font-semibold ${n === page
                      ? 'bg-maroon-900 text-white'
                      : 'border border-line text-maroon-900 hover:bg-gold-50'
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



      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-6 right-6 z-50 rounded-lg px-4 py-3 text-sm font-semibold text-white shadow-lg ${toast.type === 'success' ? 'bg-green-700' : 'bg-red-700'
            }`}
        >
          {toast.text}
        </div>
      )}


    </main>
  );
}

export default AdminCategoryAddPage;