import Link from "next/link";

export default function NotFound() {
  return (
    <main className="auth">
      <div className="box" style={{ textAlign: "center" }}>
        <h1>Not here</h1>
        <div className="sub">That page doesn’t exist or was removed.</div>
        <Link href="/" className="btn gold big block">
          Back to home
        </Link>
      </div>
    </main>
  );
}
