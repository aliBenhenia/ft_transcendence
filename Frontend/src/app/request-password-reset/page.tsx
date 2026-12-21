"use client";
import { AuthShell, brand } from "@/components/brand";
import Link from "next/link";

import { useState, useEffect } from "react";
import axios from "axios";
import { Button, message, notification } from "antd";
import { motion } from "framer-motion";
import { UserOutlined, LockOutlined, CheckCircleOutlined, SendOutlined } from "@ant-design/icons";
import { FiCheckCircle } from "react-icons/fi";
import { useRouter } from "next/navigation";

const ResetPassword = () => {
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [account, setAccount] = useState("");
  const [code, setCode] = useState("");
  const [token, setToken] = useState("");
  const [password, setPassword] = useState("");
  const [repassword, setRepassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [locateLoading, setLocateLoading] = useState(false);
  const [verifyLoading, setVerifyLoading] = useState(false);
  const [user, setUser] = useState({ email: "", fullName: "", picture: "" });

  useEffect(() => {
    // // $1.log("Reset Password page loaded", process.env.NODE_ENV);
    // // $1.log("Reset Password page loaded===>", process.env.NEXT_PUBLIC_API_URL);
  }, []);

  // Step 1: Locate Account
  const locateAccount = async () => {
    setLocateLoading(true);
    try {
      const response = await axios.post(
        `/api/secure/request-password-reset/`, // Make sure this path corresponds to your Django API
        { email:account }
      );
            message.success(response.data.message);
    } catch (err) {
      handleError(err);
    } finally {
      setLocateLoading(false);
    }
  };

 
  // Handle API errors
  const handleError = (err: any) => {
    if (err.response) {
      const { data } = err.response;
      if (data.error) message.error(data.error);
      if (data.information) notification.error({ message: "Error", description: data.information });
    } else {
      message.error("An unknown error occurred.");
    }
  };

  // Render steps with animations
  return (
    <AuthShell
      title="Forgot your password?"
      subtitle="Enter your email and we'll send you a link to choose a new one"
      icon={<SendOutlined style={{ fontSize: 28 }} />}
      footer={<>Remembered it? <Link className={brand.link} href="/signin">Back to sign in</Link></>}
    >
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          locateAccount();
        }}
      >
        <input
          type="email"
          autoComplete="email"
          placeholder="Email"
          value={account}
          onChange={(e) => setAccount(e.target.value)}
          className={brand.input}
        />
        <button type="submit" className={brand.primary} disabled={locateLoading}>
          {locateLoading ? "Sending..." : "Send reset link"}
        </button>
      </form>
    </AuthShell>
  );
};

export default ResetPassword;
