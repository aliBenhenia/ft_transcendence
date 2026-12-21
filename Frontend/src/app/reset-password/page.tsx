"use client";
import { AuthShell, brand } from "@/components/brand";
import Link from "next/link";

import { useState, useEffect, Suspense } from "react";
import axios from "axios";
import { useRouter, useSearchParams } from "next/navigation";
import { message, notification } from "antd"; // For showing messages and notifications

const ResetPassword = () => {
  const router = useRouter();
  const searchParams = useSearchParams();
  
  // Extract the uid and token from query params
  const uid = searchParams.get("uid");
  const token = searchParams.get("token");

  const [password, setPassword] = useState("");
  const [repassword, setRepassword] = useState("");
  const [loading, setLoading] = useState(false);

  // Handle form submission
  const handleSubmit = async (e:any) => {
    e.preventDefault(); // Prevent default form submission

    if (password !== repassword)
    {
      message.error("Passwords do not match.");
      return ;
    }
    if (password.length < 8 )
    {
       message.error("Password must be at least 8 characters long.");
       return ;
    }
    if (password.trim().length === 0)
    {
      message.error("Password cannot contain spaces!");
      return ;
    }
    setLoading(true);
    // $1.log(uid)
    // $1.log(token)
    try {
      const response = await axios.post(
        `/api/secure/reset-password/`, // Make sure this URL is correct for your backend
        {
          uid,
          token,
          newPassword:password,
        }
      );
      if (response?.data?.error === "Invalid format") {
        message.error(response?.data?.error || "Invalid format");
        return;
      }
      message.success("Password reset successful!");
      router.push("/signin"); // Redirect to login page after successful password reset
    } catch (err) {
      handleError(err);
    } finally {
      setLoading(false);
    }
  };

  // Handle API errors
  const handleError = (err:any) => {
    if (err.response) {
      const { data } = err.response;
      if (data.error) message.error(data.error);
      if (data.information) notification.error({ message: "Error", description: data.information });
    } else {
      message.error("An unknown error occurred.");
    }
  };

  return (
    <AuthShell
      title="Choose a new password"
      subtitle="Use at least 8 characters"
      footer={<Link className={brand.link} href="/signin">Back to sign in</Link>}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <input
          type="password"
          autoComplete="new-password"
          placeholder="New password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className={brand.input}
          required
        />
        <input
          type="password"
          autoComplete="new-password"
          placeholder="Confirm new password"
          value={repassword}
          onChange={(e) => setRepassword(e.target.value)}
          className={brand.input}
          required
        />
        <button type="submit" disabled={loading} className={brand.primary}>
          {loading ? "Saving..." : "Save new password"}
        </button>
      </form>
    </AuthShell>
  );
};

const ResetPasswordWrapper = () => (
  <Suspense fallback={<div>Loading...</div>}>
    <ResetPassword />
  </Suspense>
);

export default ResetPasswordWrapper;