
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Wallet, Mail, Lock, ArrowRight } from "lucide-react";

import Button from "../../components/common/Button";
import { api } from "../../services/api";

interface LoginResponse {
  success: boolean;
  message: string;
  access_token: string;
  user: {
    id: number;
    full_name: string;
    email: string;
    role: "Manager" | "Executive";
  };
}

export default function LoginPage() {
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleLogin = async (
    event: React.FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault();

    if (!email.trim() || !password) {
      setError("Please enter your email and password.");
      return;
    }

    try {
      setLoading(true);
      setError("");

      const response = await api.post<LoginResponse>(
        "/auth/login",
        {
          email: email.trim(),
          password,
        }
      );

      localStorage.setItem(
        "budget_token",
        response.access_token
      );

      localStorage.setItem(
        "budget_user",
        JSON.stringify(response.user)
      );

      if (response.user.role === "Manager") {
        navigate("/manager", { replace: true });
      } else {
        navigate("/", { replace: true });
      }

    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to login. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-page">
      <div className="login-card">

        <div className="login-brand">
          <div className="login-logo">
            <Wallet size={28} />
          </div>

          <h1>BudgetFlow</h1>
          <p>Budget Management System</p>
        </div>

        <div className="login-heading">
          <h2>Welcome back</h2>
          <p>Sign in to access your workspace.</p>
        </div>

        <form onSubmit={handleLogin}>
          <label>Email Address</label>

          <div className="login-input">
            <Mail size={18} />

            <input
              type="email"
              placeholder="Enter your email"
              value={email}
              onChange={(event) =>
                setEmail(event.target.value)
              }
              required
            />
          </div>

          <label>Password</label>

          <div className="login-input">
            <Lock size={18} />

            <input
              type="password"
              placeholder="Enter your password"
              value={password}
              onChange={(event) =>
                setPassword(event.target.value)
              }
              required
            />
          </div>

          {error && (
            <p className="login-error">
              {error}
            </p>
          )}

          <Button
            type="submit"
            className="login-submit"
            disabled={loading}
          >
            {loading ? "Signing in..." : "Sign In"}
            {!loading && <ArrowRight size={18} />}
          </Button>
        </form>

        <p className="login-footer">
          Secure Budget Management Workspace
        </p>

      </div>
    </div>
  );
}
