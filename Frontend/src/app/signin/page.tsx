"use client";

import { useRef, useState, ChangeEvent,useEffect } from "react";
import { FaEye, FaEyeSlash } from "react-icons/fa";
import Link from "next/link";
import { AuthShell, brand } from "@/components/brand";
import { useRouter } from "next/navigation";
import { message } from "antd";
import axios from "axios";
import logoOAuth from "../assets/42_logo.png";
import Image from "next/image";
import { getFeatures, goTo42 } from "@/utils/features";

export default function SignIn() {
  const inputEmail = useRef<HTMLInputElement>(null);
  const inputPassword = useRef<HTMLInputElement>(null);
  const [data, setData] = useState({ email: "", password: "" });
  const [error, setError] = useState<Record<string, string>>({});
  const [hidePass, setHidePass] = useState(true);
  const [loading, setLoading] = useState(false);
  const [passErr, setPassErr] = useState(false);
  const [isLogged, setIsLogged] = useState(true);
  const [oauth42, setOauth42] = useState<string | null>(null);
  const router = useRouter();
  useEffect(() => {
    const token = localStorage.getItem("accessToken");
    getFeatures().then((f) => setOauth42(f.oauth42));
    if (!token) return;
    const checkisLogged = async () => {
      setIsLogged(false);
      // console.log("===> ",process.env.NEXT_PUBLIC_API_URL)
      try {
        const res = await axios.get(`/api/account/profile/`, {
            headers: {
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json'
            },
        });
        if (res.status === 200) {
          router.push("/dashboard");
        }
    } catch (err: any) {
      // $1.log(err.status);
        setIsLogged(true);
    }
      
    };
    checkisLogged();
  }, []);

  const isAllSpaces = (str: string): boolean => {
    return str.trim().length === 0;
  };

  const validatePassword = (password: string) => {
    if (password.length < 8) {
      setPassErr(true);
      return false;
    } else {
      setPassErr(false);
      return true;
    }
  };

  const isValidInput = (input: React.RefObject<HTMLInputElement | null>) => {
    const value = input.current?.value || "";
    if (input.current?.type !== "password") {
      if (value.trim() === "") {
        return { valid: false, error: "Field is required" };
      } else if (!value) {
        return { valid: false, error: "Invalid email address" };
      }
    } else {
      if (value.length === 0) {
        return { valid: false, error: "Field is required" };
      }
      if (isAllSpaces(value)) {
        return { valid: false, error: "Field does not accept all spaces" };
      }
      if (value.length < 8) {
        return { valid: false, error: "Password must be at least 8 characters long" };
      }
    }
    return { valid: true, error: "" };
  };

  const handleInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setData((prev) => ({ ...prev, [name]: value }));
    setError((prev) => ({ ...prev, [name]: "" }));

    if (name === "password") {
      validatePassword(value);
    }
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLoading(true);  // Start loading state

    const emailValidation = isValidInput(inputEmail);
    const passwordValidation = isValidInput(inputPassword);
    const newError: Record<string, string> = {};

    // if (!emailValidation.valid) {
    //   newError.email = emailValidation.error;
    // }
    // if (!passwordValidation.valid) {
    //   newError.password = passwordValidation.error;
    // }
    // setError(newError);
    // if (!emailValidation.valid || !passwordValidation.valid) {
    //   setLoading(false);  // Stop loading if there's an invalid field
    //   return;
    // }

    try {
      const response = await axios.post(`/api/login/token/`, {
        email: data.email,
        password: data.password,
      });
      setLoading(true);

      const result = response.data;
      if (response.status == 200) {
        if (result["2FA"] === true) {
          localStorage.setItem(`user_id`,result.user_id)
          message.success("We emailed you a login code");
          router.push("/2fa");
          setLoading(false);
          return;
        }
        setLoading(true);
        message.success("Login success");
        localStorage.setItem("accessToken", result.access);
        router.push("/dashboard");
      } else {
        message.error("Error during login");
        setError((prev) => ({ ...prev, general: "Login failed" }));
      }
    } catch (error: any) {
      // $1.log(error);
      message.error(error.response?.data?.error || "The site could not be reached. Please try again.");
    } finally {
      
      setLoading(false);  // Always stop loading when the request completes
    }
  };
  // OAuth login
  const handleLogin = () => {
    if (oauth42) goTo42(oauth42);
  };
  return (
    <>
      {!isLogged ? null : (
        <AuthShell
          title="Welcome back"
          subtitle="Sign in to play, chat and climb the levels"
          footer={<>Don&apos;t have an account? <Link className={brand.link} href="/signup">Create one</Link></>}
        >
          {oauth42 && (
            <>
              <button onClick={handleLogin} className={brand.secondary}>
                <Image src={logoOAuth} alt="42 logo" width={24} height={24} />
                <span className="text-lg font-semibold">Sign in with 42</span>
              </button>
              <div className="my-6 flex items-center">
                <div className="flex-grow border-t border-gray-600"></div>
                <span className="mx-4 text-gray-400 text-sm">or with your email</span>
                <div className="flex-grow border-t border-gray-600"></div>
              </div>
            </>
          )}
          <form className="space-y-4" onSubmit={handleSubmit}>
            <div>
              <input
                ref={inputEmail}
                type="email"
                name="email"
                autoComplete="email"
                placeholder="Email"
                className={brand.input}
                value={data.email}
                onChange={handleInputChange}
              />
              {error.email && <p className={brand.error}>{error.email}</p>}
            </div>
            <div className="relative">
              <input
                autoComplete="current-password"
                ref={inputPassword}
                type={hidePass ? "password" : "text"}
                name="password"
                placeholder="Password"
                className={`${brand.input} pr-12`}
                value={data.password}
                onChange={handleInputChange}
              />
              <button
                type="button"
                aria-label={hidePass ? "Show password" : "Hide password"}
                className="absolute inset-y-0 right-4 flex items-center text-gray-400 hover:text-white transition-colors"
                onClick={() => setHidePass(!hidePass)}
              >
                {!hidePass ? <FaEye /> : <FaEyeSlash />}
              </button>
            </div>
            {error.password && !passErr && <p className={brand.error}>{error.password}</p>}
            <div className="flex justify-end">
              <Link className="text-sm text-gray-400 hover:text-white" href="/request-password-reset">
                Forgot your password?
              </Link>
            </div>
            <button type="submit" className={brand.primary} disabled={loading}>
              {loading ? "Signing in..." : "Sign in"}
            </button>
          </form>
          {error.general && <p className="text-red-400 text-center mt-4">{error.general}</p>}
        </AuthShell>
      )}
    </>
  );
}
