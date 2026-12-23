// ```jsx
"use client";

import React, { useEffect, useState, useRef, ChangeEvent } from "react";
import { getFeatures, goTo42 } from "@/utils/features";
import { message } from 'antd';
import { FaEye, FaEyeSlash } from "react-icons/fa";
import axios from 'axios';
import logoOAuth from "../assets/42_logo.png";
import Image from "next/image";
import Link from 'next/link';
import { motion } from 'framer-motion';
import { AuthShell, brand } from "@/components/brand";

interface ErrorProps {
  [key: string]: string;
}

export default function CreateAccount() {
  const [hidePass, setHidePass] = useState<boolean>(true);
  const [hideConfirmPass, setHideConfirmPass] = useState<boolean>(true);
  const [isTermsAccepted, setIsTermsAccepted] = useState<boolean>(false);
  const [oauth42, setOauth42] = useState<string | null>(null);
  const [error, setError] = useState<ErrorProps>({});
  const [data, setData] = useState<ErrorProps>({});
  const inputFname = useRef<HTMLInputElement>(null);
  const inputLname = useRef<HTMLInputElement>(null);
  const inputEmail = useRef<HTMLInputElement>(null);
  const inputUsername = useRef<HTMLInputElement>(null);
  const inputPassword = useRef<HTMLInputElement>(null);
  const inputConfirmPassword = useRef<HTMLInputElement>(null);
  
  useEffect(() => {
    getFeatures().then((f) => setOauth42(f.oauth42));
  }, []);

  const isAllSpaces = (str: string): boolean => str.trim().length === 0;
  
  const isValidInput = (input: React.RefObject<HTMLInputElement | null>, confirmPasswordInput?: React.RefObject<HTMLInputElement | null>) => {
    const value = input.current?.value || "";
    if (input.current?.type != 'password') {
      return value.trim() === "" ? { valid: false, error: 'Field is required' } : { valid: true, error: '' };
    } else {
      if (value.length === 0) return { valid: false, error: 'Field is required' };
      if (isAllSpaces(value)) return { valid: false, error: 'Field does not accept all spaces' };
      if (value.length < 12) return { valid: false, error: 'At least 12 characters, with a capital letter, a small letter, a number and a symbol' };
    }
    return { valid: true, error: '' };
  };
  
  const handleInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    const name = e.target.name;
    setError((prev) => ({ ...prev, [name]: '' }));
  };
  
  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    let isFormValid = true;
    const newError: Record<string, string> = {};
    const newData: Record<string, string> = {};
    const fnameValidation = isValidInput(inputFname);
    if (!fnameValidation.valid) {
      isFormValid = false;
      newError.firstName = fnameValidation.error;
    } else {
      newData.first_name = inputFname.current?.value || "";
    }
    const lnameValidation = isValidInput(inputLname);
    if (!lnameValidation.valid) {
      isFormValid = false;
      newError.lastName = lnameValidation.error;
    } else {
      newData.last_name = inputLname.current?.value || "";
    }
    const emailValidation = isValidInput(inputEmail);
    if (!emailValidation.valid) {
      isFormValid = false;
      newError.email = emailValidation.error;
    } else {
      newData.email = inputEmail.current?.value || "";
    }
    const usernameValidation = isValidInput(inputUsername);
    if (!usernameValidation.valid) {
      isFormValid = false;
      newError.username = usernameValidation.error;
    } else {
      newData.username = inputUsername.current?.value || "";
    }
    const passwordValidation = isValidInput(inputPassword, inputConfirmPassword);
    if (!passwordValidation.valid) {
      isFormValid = false;
      newError.password = passwordValidation.error;
    } else {
      newData.password = inputPassword.current?.value || "";
    }
    const confirmPasswordValidation = isValidInput(inputConfirmPassword, inputPassword);
    if (!confirmPasswordValidation.valid) {
      isFormValid = false;
      newError.confirmPassword = confirmPasswordValidation.error;
    } else {
      newData.repassword = inputConfirmPassword.current?.value || "";
    }
    setError(newError);
    setData(newData);
    if (!isFormValid)
      return;
    if (newData.password !== newData.repassword) {
      setError(prev => ({ ...prev, confirmPassword: 'Passwords do not match' }));
      return;
    }
    if (newData.password.length < 8 || newData.repassword.length < 8) {
      setError(prev => ({ ...prev, password: 'Password must be at least 8 characters long' }));
      return;
    }
    try {
      const response = await axios.post(`/api/register/create-account/`, newData, {
        headers: {
          'Content-Type': 'application/json',
        },
      });
      if (response.status == 201) {
        message.success('Registration successful! ');
        window.location.href = "/signin";
      }
      else if (response.status == 409) {
        message.error('Email already exists, or username ');
      }
      else {
        message.error('Registration failed. Please check your details');
      }
    } catch (error: any) {
      if (error?.response?.status == 400) {
        message.error(error?.response?.data?.error);
        return;
      }
      if (error.response) {
        const errorMsg = error.response.data?.error || error.response.data?.detail || 'Registration failed. Please check your details.';
        message.error(errorMsg);
        setError(prev => ({ ...prev, general: errorMsg }));
      } else if (error.request) {
        message.error('No response from server. Please try again later.');
        setError(prev => ({ ...prev, general: 'No response from server. Please try again later.' }));
      } else {
        message.error(`Registration error: ${error.message}`);
        setError(prev => ({ ...prev, general: `Registration error: ${error.message}` }));
      }
    }
  };
  
  const handleRegisterRemote = () => {
    if (oauth42) goTo42(oauth42);
  };

  return (
    <AuthShell
      title="Create your account"
      subtitle="Free. Takes a minute."
      footer={<>Already have an account? <Link href="/signin" className={brand.link}>Sign in</Link></>}
    >
          {oauth42 && <><div className="flex flex-col space-y-4 mb-6">
            <button onClick={handleRegisterRemote} className={brand.secondary}>
              <Image src={logoOAuth} alt="42 logo" width={24} height={24} />
              <span className="text-lg font-semibold">Sign up with 42</span>
            </button>
          </div>

          <div className="relative my-6">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-gray-600"></div>
            </div>
            <div className="relative flex justify-center text-sm">
              <span className="px-2 bg-brand-bg text-gray-500">or with your email</span>
            </div>
          </div></>}

          <form className="space-y-4" onSubmit={handleSubmit}>
            <div className="flex flex-col gap-4 sm:flex-row">
              <div className="flex-1">
                <input
                  autoComplete="off"
                  type="text"
                  name="firstName"
                  placeholder="First name"
                  className={brand.input}
                  ref={inputFname}
                  onChange={handleInputChange}
                />
                {error.firstName && <p className="text-red-400 text-sm mt-1">{error.firstName}</p>}
              </div>
              <div className="flex-1">
                <input
                  autoComplete="off"
                  type="text"
                  name="lastName"
                  placeholder="Last name"
                  className={brand.input}
                  ref={inputLname}
                  onChange={handleInputChange}
                />
                {error.lastName && <p className="text-red-400 text-sm mt-1">{error.lastName}</p>}
              </div>
            </div>
            
            <div>
              <input
                autoComplete="off"
                type="text"
                name="username"
                placeholder="Username"
                className={brand.input}
                ref={inputUsername}
                onChange={handleInputChange}
              />
              {error.username && <p className="text-red-400 text-sm mt-1">{error.username}</p>}
            </div>
            
            <div>
              <input
                autoComplete="off"
                type="email"
                name="email"
                placeholder="Email"
                className={brand.input}
                ref={inputEmail}
                onChange={handleInputChange}
              />
              {error.email && <p className="text-red-400 text-sm mt-1">{error.email}</p>}
            </div>
            
            <div className="space-y-4">
              <div className="relative">
                <div className='relative'>
                  <span
                    className="absolute inset-y-0 right-4 flex items-center cursor-pointer text-gray-400 hover:text-white transition-colors"
                    onClick={() => setHidePass(!hidePass)}
                  >
                    {hidePass ? <FaEyeSlash /> : <FaEye />}
                  </span>
                  <input
                    autoComplete="off"
                    type={hidePass ? 'password' : 'text'}
                    name="password"
                    placeholder="Password"
                    className={`${brand.input} pr-12`}
                    ref={inputPassword}
                    onChange={handleInputChange}
                  />
                </div>
                {error.password && <p className="text-red-400 text-sm mt-1">{error.password}</p>}
              </div>
              
              <div className="relative">
                <div className='relative'>
                  <span
                    className="absolute inset-y-0 right-4 flex items-center cursor-pointer text-gray-400 hover:text-white transition-colors"
                    onClick={() => setHideConfirmPass(!hideConfirmPass)}
                  >
                    {hideConfirmPass ? <FaEyeSlash /> : <FaEye />}
                  </span>
                  <input
                    autoComplete="off"
                    type={hideConfirmPass ? 'password' : 'text'}
                    name="confirmPassword"
                    placeholder="Repeat password"
                    className={`${brand.input} pr-12`}
                    ref={inputConfirmPassword}
                    onChange={handleInputChange}
                  />
                </div>
                {error.confirmPassword && <p className="text-red-400 text-sm mt-1">{error.confirmPassword}</p>}
              </div>
            </div>
            
            <button type="submit" className={brand.primary}>
              Create account
            </button>
            
            {error.general && <p className="text-red-400 text-center mt-4">{error.general}</p>}
          </form>
    </AuthShell>
  );
}
