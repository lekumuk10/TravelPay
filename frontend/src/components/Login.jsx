import { useState } from "react";

function Login({ onLogin, onRegister }) {
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();

    setError("");

    if (!identifier || !password) {
      setError("Please enter your email/phone and password.");
      return;
    }

    setLoading(true);

    try {
      const isEmail = identifier.includes("@");

      const body = isEmail
        ? {
            email: identifier,
            password,
          }
        : {
            phone: identifier,
            password,
          };

      const response = await fetch(
        "http://localhost:5000/api/auth/login",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(body),
        }
      );

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Unable to login");
      }

      localStorage.setItem(
        "travelpay_token",
        data.token
      );

      localStorage.setItem(
        "travelpay_customer",
        JSON.stringify(data.customer)
      );

      onLogin(data.customer);

    } catch (error) {
      setError(error.message);

    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page">

      <div className="auth-card">

        <button
          className="back-button"
          onClick={onRegister}
        >
          ← Back
        </button>

        <div className="auth-logo">
          Travel<span>Pay</span>
        </div>

        <h1>Welcome Back</h1>

        <p className="auth-subtitle">
          Login to manage your bookings
        </p>

        {error && (
          <div className="error-message">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit}>

          <div className="form-group">

            <label>Email or Phone</label>

            <input
              type="text"
              placeholder="Enter email or phone"
              value={identifier}
              onChange={(e) =>
                setIdentifier(e.target.value)
              }
            />

          </div>

          <div className="form-group">

            <label>Password</label>

            <input
              type="password"
              placeholder="Enter password"
              value={password}
              onChange={(e) =>
                setPassword(e.target.value)
              }
            />

          </div>

          <button
            type="submit"
            className="auth-submit"
            disabled={loading}
          >
            {loading
              ? "Logging in..."
              : "Login"}
          </button>

        </form>

        <div className="auth-switch">

          Don't have an account?

          <button onClick={onRegister}>
            Create Account
          </button>

        </div>

      </div>

    </div>
  );
}

export default Login;