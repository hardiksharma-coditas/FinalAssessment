import { Link } from 'react-router-dom';

export function FieldError({ id, message }) {
  if (!message) return null;
  return (
    <p id={id} className="field-error" role="alert">
      {message}
    </p>
  );
}

export function ErrorBanner({ error }) {
  if (!error) return null;
  return (
    <p className="error-banner" role="alert">
      {error.message ?? String(error)}
    </p>
  );
}

/** Standard load state for a page: "Not found", first-load error, or loading text. */
export function LoadState({ error, loading, notFoundText = 'Not found', backTo, backLabel }) {
  if (error?.status === 404) {
    return (
      <section>
        <h1>{notFoundText}</h1>
        {backTo && <Link to={backTo}>{backLabel}</Link>}
      </section>
    );
  }
  if (error) return <ErrorBanner error={error} />;
  if (loading) return <p className="muted">Loading…</p>;
  return null;
}
