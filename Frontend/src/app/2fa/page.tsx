"use client";
import { AuthShell, brand } from "@/components/brand";

import { useState } from 'react';
import axios from 'axios';
import { message } from 'antd';
import { useRouter } from 'next/navigation';

const TwoFactorAuth = () => {
    const router = useRouter();
    const [code, setCode] = useState('');
    const [loading, setLoading] = useState(false);
    const token = typeof window !== 'undefined' ? localStorage.getItem('accessToken') : null;

    const verify2FACode = async () => {
        const user_id = localStorage.getItem(`user_id`);
        try {
            setLoading(true);
            const response = await axios.post(`/api/secure/verification/check/`, 
                { code,user_id }, 
            );
            localStorage.setItem(`accessToken`,response.data.access);
            localStorage.removeItem('user_id');
            router.push("/dashboard");
        } catch (error:any) {
            if (error.response) {
                message.error(error.response.data.error);
            } else {
                message.error("An unexpected error occurred.");
            }

        } finally {
            setLoading(false);
        }
    };

    return (
        <AuthShell
            title="Check your email"
            subtitle="Enter the 6-digit code we just sent you"
            footer={<a className={brand.link} href="/signin">Use another account</a>}
        >
            <form
                className="space-y-4"
                onSubmit={(e) => {
                    e.preventDefault();
                    verify2FACode();
                }}
            >
                <input
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    placeholder="123456"
                    className={`${brand.input} text-center text-2xl tracking-[0.5em]`}
                />
                <button type="submit" className={brand.primary} disabled={loading}>
                    {loading ? "Checking..." : "Verify code"}
                </button>
            </form>
        </AuthShell>
    );
};

export default TwoFactorAuth;