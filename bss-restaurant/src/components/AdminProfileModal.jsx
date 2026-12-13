import { useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Camera, UserRound, X } from 'lucide-react';

const MAX_PROFILE_IMAGE_SIZE = 2 * 1024 * 1024;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function AdminProfileModal({
  profile,
  theme,
  onClose,
  onSave,
}) {
  const [draft, setDraft] = useState(profile);
  const [error, setError] = useState('');
  const fileInputRef = useRef(null);
  const isDark = Boolean(theme.isDark);

  const handlePhotoChange = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setError('Choose an image file for the profile photo.');
      return;
    }

    if (file.size > MAX_PROFILE_IMAGE_SIZE) {
      setError('Profile photos must be 2 MB or smaller.');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== 'string') {
        setError('Could not read the selected profile photo.');
        return;
      }

      setDraft((current) => ({ ...current, image: reader.result }));
      setError('');
    };
    reader.onerror = () => {
      setError('Could not read the selected profile photo.');
    };
    reader.readAsDataURL(file);
    event.target.value = '';
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    const name = draft.name.trim();
    const email = draft.email.trim();

    if (!name) {
      setError('Enter the admin name.');
      return;
    }
    if (!EMAIL_PATTERN.test(email)) {
      setError('Enter a valid contact email address.');
      return;
    }

    const saved = onSave({
      ...draft,
      name,
      email,
      phone: draft.phone.trim(),
    });

    if (saved) {
      onClose();
    } else {
      setError('Unable to save the profile in this browser.');
    }
  };

  return createPortal(
    <div
      className={`theme-accent-controls fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs ${
        isDark ? 'theme-dark' : ''
      }`}
      style={{ '--theme-accent': theme.primary }}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="admin-profile-title"
        className="theme-modal animate-slide-fade w-full max-w-lg overflow-hidden rounded-xl bg-white shadow-2xl"
      >
        <header className="theme-modal-header flex items-center justify-between border-b border-stone-200 px-6 py-4">
          <div>
            <h2
              id="admin-profile-title"
              className="text-lg font-bold text-stone-900"
            >
              Admin Profile
            </h2>
            <p className="mt-1 text-xs text-stone-500">
              Update your profile information.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close admin profile editor"
            className="rounded-lg p-1 text-stone-500 transition-colors hover:bg-stone-100 hover:text-stone-800"
          >
            <X className="h-5 w-5" />
          </button>
        </header>

        <form onSubmit={handleSubmit}>
          <div className="space-y-5 px-6 py-6">
            <div className="flex items-center gap-4">
              {draft.image ? (
                <img
                  src={draft.image}
                  alt=""
                  className="h-16 w-16 rounded-full border border-stone-200 object-cover"
                />
              ) : (
                <span
                  className="flex h-16 w-16 items-center justify-center rounded-full"
                  style={{
                    backgroundColor: theme.primary,
                    color: theme.buttonText,
                  }}
                >
                  <UserRound className="h-8 w-8" />
                </span>
              )}
              <div className="flex flex-wrap gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handlePhotoChange}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-2 rounded-md px-3 py-2 text-sm font-semibold shadow-sm transition-all hover:brightness-95"
                  style={{
                    backgroundColor: theme.primary,
                    color: theme.buttonText,
                  }}
                >
                  <Camera className="h-4 w-4" />
                  Change photo
                </button>
                {draft.image && (
                  <button
                    type="button"
                    onClick={() =>
                      setDraft((current) => ({ ...current, image: '' }))
                    }
                    className="rounded-md border border-stone-300 px-3 py-2 text-sm font-medium text-stone-700 transition-colors hover:bg-stone-100"
                  >
                    Remove
                  </button>
                )}
              </div>
            </div>

            <label className="block text-sm font-medium text-stone-700">
              Name
              <input
                type="text"
                value={draft.name}
                onChange={(event) => {
                  setDraft((current) => ({
                    ...current,
                    name: event.target.value,
                  }));
                  setError('');
                }}
                className="theme-control mt-1.5 w-full rounded-md border border-stone-300 bg-transparent px-3 py-2 text-sm text-stone-800 outline-none focus:border-stone-500"
                required
              />
            </label>

            <label className="block text-sm font-medium text-stone-700">
              Contact Email
              <input
                type="email"
                value={draft.email}
                onChange={(event) => {
                  setDraft((current) => ({
                    ...current,
                    email: event.target.value,
                  }));
                  setError('');
                }}
                className="theme-control mt-1.5 w-full rounded-md border border-stone-300 bg-transparent px-3 py-2 text-sm text-stone-800 outline-none focus:border-stone-500"
                required
              />
            </label>

            <label className="block text-sm font-medium text-stone-700">
              Phone Number
              <input
                type="tel"
                value={draft.phone}
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    phone: event.target.value,
                  }))
                }
                className="theme-control mt-1.5 w-full rounded-md border border-stone-300 bg-transparent px-3 py-2 text-sm text-stone-800 outline-none focus:border-stone-500"
              />
            </label>

            {error && (
              <p role="alert" className="text-sm font-medium text-red-600">
                {error}
              </p>
            )}
          </div>

          <footer className="theme-modal-footer flex items-center justify-end gap-3 border-t border-stone-200 bg-white px-6 py-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-md border border-stone-300 bg-white px-4 py-2 text-sm font-medium text-stone-700 transition-colors hover:bg-stone-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-md px-5 py-2 text-sm font-semibold shadow-sm transition-all hover:brightness-95"
              style={{
                backgroundColor: theme.primary,
                color: theme.buttonText,
              }}
            >
              Save Changes
            </button>
          </footer>
        </form>
      </section>
    </div>,
    document.body
  );
}
