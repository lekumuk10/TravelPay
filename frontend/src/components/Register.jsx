import { useState } from "react";

function Register({ onLogin, onRegistered }) {

  const [form, setForm] = useState({
    first_name: "",
    last_name: "",
    email: "",
    phone: "",
    password: "",
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const handleChange = (e) => {
    setForm({
      ...form,
      [e.target.name]: e.target.value,
    });
  };

  const handleSubmit = async (e) => {

    e.preventDefault();

    setError("");
    setSuccess("");

    if (
      !form.first_name ||
      !form.last_name ||
      !form.phone ||
      !form.password
    ) {
      setError(
        "First name, last name, phone and password are required."
      );
      return;
    }

    if (form.password.length < 8) {
      setError(
        "Password must be at least 8 characters."
      );
      return;
    }

    setLoading(true);

    try {

      const response = await fetch(
        "http://localhost:5000/api/auth/register",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(form),
        }
      );

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(
          data.message || "Registration failed"
        );
      }

      setSuccess(
        "Account created successfully. You can now login."
      );

      setForm({
        first_name: "",
        last_name: "",
        email: "",
        phone: "",
        password: "",
      });

      setTimeout(() => {
        onRegistered();
      }, 1500);

    } catch (error) {

      setError(error.message);

    } finally {

      setLoading(false);

    }
  };

  return (
    <div className="auth-page">

      <div className="auth-card register-card">

        <button
          className="back-button"
          onClick={onLogin}
        >
          ← Back
        </button>

        <div className="auth-logo">
          Travel<span>Pay</span>
        </div>

        <h1>Create Account</h1>

        <p className="auth-subtitle">
          Start your TravelPay journey
        </p>

        {error && (
          <div className="error-message">
            {error}
          </div>
        )}

        {success && (
          <div className="success-message">
            {success}
          </div>
        )}

        <form onSubmit={handleSubmit}>

          <div className="form-row">

            <div className="form-group">

              <label>First Name</label>

              <input
                name="first_name"
                type="text"
                placeholder="John"
                value={form.first_name}
                onChange={handleChange}
              />

            </div>

            <div className="form-group">

              <label>Last Name</label>

              <input
                name="last_name"
                type="text"
                placeholder="Doe"
                value={form.last_name}
                onChange={handleChange}
              />

            </div>

          </div>

          <div className="form-group">

            <label>
              Email
              <span className="optional">
                Optional
              </span>
            </label>

            <input
              name="email"
              type="email"
              placeholder="john@example.com"
              value={form.email}
              onChange={handleChange}
            />

          </div>

          <div className="form-group">

            <label>Phone Number</label>

            <input
              name="phone"
              type="tel"
              placeholder="0712345678"
              value={form.phone}
              onChange={handleChange}
            />

          </div>

          <div className="form-group">

            <label>Password</label>

            <input
              name="password"
              type="password"
              placeholder="Minimum 8 characters"
              value={form.password}
              onChange={handleChange}
            />

          </div>

          <button
            type="submit"
            className="auth-submit"
            disabled={loading}
          >
            {loading
              ? "Creating Account..."
              : "Create Account"}
          </button>

        </form>

        <div className="auth-switch">

          Already have an account?

          <button onClick={onLogin}>
            Login
          </button>

        </div>

      </div>

    </div>
  );
}

export default Register;