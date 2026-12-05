import { useEffect, useState, type FormEvent } from "react";
import { ChevronLeft, ChevronRight, ImageOff, Loader2 } from "lucide-react";
import AddHeadercomponent from "../components/AddHeadercomponent";
import AddFieldcomponent from "../components/AddFieldcomponent";
import { api, toApiError, useGet } from "../../api/API";
import { useAdminAuth } from "../context/AdminAuthContext";
import { formatRupees } from "../../utils/format";

// itemType is exactly what the server stores: 'single' or 'combo'
const emptyForm = { name: '', itemType: 'single', description: '', price: '', dietaryType: '' };

const ItemTypeChoices = [
  { value: 'single', label: 'Single item', hint: 'One dish, e.g. Chicken 65' },
  { value: 'combo', label: 'Combo', hint: 'A meal / package of several dishes' },
];
const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10 MB, same limit as the server
const PageSize = 5; // food items per page in the table

export function AdminFoodAndCatering() {
  const [form, setForm] = useState(emptyForm);
  // the picked image stays in the browser until Save; the server uploads it to Cloudinary
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [error, setError] = useState('');
  // true once "Add Food & Catering" is clicked, which shows the form
  const [formOpen, setFormOpen] = useState(false);

  //=======================Load the food list===========================//
  // GET /api/admin/foods needs the admin token in the Authorization header
  const { token, signOut } = useAdminAuth();
  const [saving, setSaving] = useState(false);
  const [page, setPage] = useState(1); // page being shown (5 items per page)
  // useGet loads again by itself whenever `page` changes
  const { data, error: listError, loading, refetch } = useGet('getAdminFoods', {
    params: { page, limit: PageSize },
    config: { headers: { Authorization: `Bearer ${token}` } },
  });
  const foods = data?.foods;
  const total = data?.total ?? 0;
  const totalPages = Math.max(Math.ceil(total / PageSize), 1);

  // page went past the end (e.g. items removed) → go back to the last page
  useEffect(() => {
    if (data && data.foods.length === 0 && page > 1) setPage(Math.max(Math.ceil(data.total / PageSize), 1));
  }, [data, page]);

  // expired or invalid admin token -> back to the login page
  useEffect(() => {
    if (listError?.status === 401) signOut();
  }, [listError, signOut]);

  // show the picked file as a local preview; free the old preview when it changes
  useEffect(() => {
    if (!imageFile) {
      setPreviewUrl('');
      return;
    }
    const url = URL.createObjectURL(imageFile);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [imageFile]);

  function handleImageChange(file: File | null) {
    setError('');
    if (file && file.size > MAX_FILE_SIZE) {
      setImageFile(null);
      setError('Image must be 10 MB or smaller.');
      return;
    }
    setImageFile(file);
  }

  function openForm() {
    setFormOpen(true);
  }

  function closeForm() {
    setForm(emptyForm);
    setImageFile(null);
    setError('');
    setFormOpen(false);
  }

  //=======================Form Submit===========================//
  async function handleSubmit(e: FormEvent) {
    e.preventDefault(); // stop the browser reloading the page on submit
    setError('');

    // 1. quick checks so we don't send a request we know will fail
    if (!form.name.trim()) return setError('Please enter a name.');
    if (form.price === '' || Number(form.price) < 0) return setError('Please enter a valid price.');
    if (!form.dietaryType) return setError('Please choose a dietary type.');

    // 2. a file can't go inside JSON, so build a multipart form instead.
    //    The field names must match what the server reads (req.body.* and upload.single('image')).
    const body = new FormData();
    body.append('name', form.name.trim());
    body.append('itemType', form.itemType); // 'single' or 'combo'
    body.append('price', form.price);
    body.append('dietaryType', form.dietaryType);
    if (form.description.trim()) body.append('description', form.description.trim());
    if (imageFile) body.append('image', imageFile);

    setSaving(true);
    try {
      // 3. send it. The shared `api` defaults to Content-Type: application/json, which makes
      //    axios turn FormData into JSON and drop the file. Saying multipart/form-data here
      //    stops that; the browser then fills in the real header with the boundary.
      await api.post('/admin/foods', body, {
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'multipart/form-data' },
      });
      closeForm();
      // newest items are shown first → go to page 1 (or reload it if already there)
      if (page === 1) refetch();
      else setPage(1);
    } catch (err) {
      const apiError = toApiError(err);
      if (apiError.status === 401) return signOut();
      setError(apiError.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="container-page pt-4 pb-10">
      <AddHeadercomponent title="Food & Catering" buttonText="Add Food & Catering" onButtonClick={openForm} />
      {formOpen && (
      <form onSubmit={handleSubmit} className="w-full max-w-xl rounded-xl border border-line bg-white p-6 shadow-sm">
        {/* Combo or single item: two big choices instead of a dropdown, so it can't be missed */}
        <fieldset className="mb-4">
          <legend className="mb-1 block text-xs font-semibold text-ink">Add this as</legend>
          <div className="grid grid-cols-2 gap-2">
            {ItemTypeChoices.map((choice) => {
              const selected = form.itemType === choice.value;
              return (
                <label
                  key={choice.value}
                  className={`cursor-pointer rounded-lg border px-3 py-2.5 transition ${
                    selected ? 'border-maroon-900 bg-maroon-900 text-white' : 'border-line bg-white text-ink hover:bg-gray-50'
                  }`}
                >
                  <input
                    type="radio"
                    name="itemType"
                    value={choice.value}
                    checked={selected}
                    onChange={() => setForm({ ...form, itemType: choice.value })}
                    className="sr-only"
                  />
                  <span className="block text-xs font-bold">{choice.label}</span>
                  <span className={`block text-[11px] ${selected ? 'text-white/80' : 'text-muted'}`}>{choice.hint}</span>
                </label>
              );
            })}
          </div>
        </fieldset>

        <AddFieldcomponent
          label="Name"
          autoFocus
          value={form.name}
          onChange={(name) => setForm({ ...form, name })}
          placeholder={form.itemType === 'combo' ? 'e.g. South Indian Wedding Meals' : 'e.g. Chicken Biriyani'}
        />

        <AddFieldcomponent
          label="Price per plate"
          type="number"
          value={form.price}
          onChange={(price) => setForm({ ...form, price })}
          placeholder="e.g. 450"
        />

        <AddFieldcomponent
          label="Dietary Type"
          value={form.dietaryType}
          onChange={(dietaryType) => setForm({ ...form, dietaryType })}
          dropdownOptions={['Vegetarian', 'Non-Vegetarian']}
        />

        <AddFieldcomponent
          label="Description"
          rows={4}
          value={form.description}
          onChange={(description) => setForm({ ...form, description })}
          placeholder="Short description shown to customers"
        />
        {previewUrl && (
          <img src={previewUrl} alt="Preview" className="mb-3 h-32 w-32 rounded-lg object-cover" />
        )}
        <AddFieldcomponent
          label="Image"
          type="file"
          accept="image/*"
          onFileChange={handleImageChange}
          hint="Maximum file size: 10 MB."
        />
        
        {error && <p className="mb-3 text-xs text-red-600">{error}</p>}

        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={closeForm}
            className="cursor-pointer rounded-lg border border-line px-3.5 py-2 text-xs font-bold text-ink transition hover:bg-gray-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="cursor-pointer rounded-lg bg-maroon-900 px-3.5 py-2 text-xs font-bold text-white transition hover:opacity-90 disabled:cursor-wait disabled:opacity-60"
          >
            {saving ? 'Saving…' : 'Save'}
          </button>
        </div>
      </form>
      )}

      {/*=======================Food list===========================*/}
      <section>
        {listError && listError.status !== 401 && (
          <p role="alert" className="mb-4 rounded-lg bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
            {listError.message}
          </p>
        )}

        {loading && !foods && <p className="text-sm text-muted">Loading food items…</p>}

        {foods && foods.length === 0 && (
          <p className="text-sm text-muted">No food items yet. Click "Add Food & Catering" to add one.</p>
        )}

        {foods && foods.length > 0 && (
          <div className="overflow-x-auto rounded-xl border border-line bg-white">
            <table className="w-full min-w-160 text-left text-[13px]">
              <thead className="bg-cream text-[11px] tracking-wide text-muted uppercase">
                <tr>
                  <th className="px-4 py-3 font-semibold">Image</th>
                  <th className="px-4 py-3 font-semibold">Name</th>
                  <th className="px-4 py-3 font-semibold">Type</th>
                  <th className="px-4 py-3 font-semibold">Dietary</th>
                  <th className="px-4 py-3 font-semibold">Price / plate</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line text-ink">
                {foods.map((f) => (
                  <tr key={f.id} className="hover:bg-ivory">
                    <td className="px-4 py-3">
                      {f.image ? (
                        <img src={f.image} alt={f.name} className="h-12 w-12 rounded-lg object-cover" />
                      ) : (
                        <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-cream text-muted">
                          <ImageOff size={16} aria-hidden="true" />
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-semibold">{f.name}</p>
                      {f.description && <p className="line-clamp-1 text-xs text-muted">{f.description}</p>}
                    </td>
                    <td className="px-4 py-3 capitalize">{f.itemType}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                          f.dietaryType === 'Vegetarian' ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-700'
                        }`}
                      >
                        {f.dietaryType}
                      </span>
                    </td>
                    <td className="px-4 py-3 tabular-nums">{formatRupees(Number(f.price))}</td>
                    <td className="px-4 py-3 capitalize text-muted">{f.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            {/* Pagination: "Showing 1–5 of 8"  ‹ Prev  1 2  Next › */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-4 py-3 text-xs text-muted">
              <span className="flex items-center gap-2">
                {loading && <Loader2 size={14} className="animate-spin" aria-hidden="true" />}
                Showing {(page - 1) * PageSize + 1}–{Math.min(page * PageSize, total)} of {total}
              </span>

              <nav className="flex items-center gap-1" aria-label="Food pages">
                <button
                  type="button"
                  onClick={() => setPage(page - 1)}
                  disabled={page === 1 || loading}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-line px-2.5 py-1.5 font-semibold text-maroon-900 hover:bg-gold-50 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <ChevronLeft size={14} aria-hidden="true" /> Prev
                </button>

                {Array.from({ length: totalPages }, (_, i) => i + 1).map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setPage(n)}
                    disabled={loading}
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
                  disabled={page >= totalPages || loading}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-line px-2.5 py-1.5 font-semibold text-maroon-900 hover:bg-gold-50 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Next <ChevronRight size={14} aria-hidden="true" />
                </button>
              </nav>
            </div>
          </div>
        )}
      </section>
    </main>
  );
}
