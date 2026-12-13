import { useState, type FormEvent } from "react";
import { useLocation, useNavigate } from "react-router";
import { Button } from "@/shared/ui/Button";
import { useAuth } from "./authContext";

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [name, setName] = useState("");

  const from = (location.state as { from?: string } | null)?.from ?? "/admin";

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!name.trim()) return;
    login(name.trim());
    navigate(from, { replace: true });
  }

  return (
    <div className="login">
      <h1>Log in</h1>
      <p className="muted">Development login: any name works.</p>
      <form onSubmit={handleSubmit}>
        <label>
          Name
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            autoFocus
          />
        </label>
        <Button type="submit">Log in</Button>
      </form>
    </div>
  );
}
