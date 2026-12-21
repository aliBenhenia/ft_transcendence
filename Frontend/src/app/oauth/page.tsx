"use client";

import { useEffect, useState, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import axios from 'axios';
import { message } from 'antd';
import { useRouter } from 'next/navigation';

const OAuthCallback = () => {
  const searchParams = useSearchParams();
  const [loading, setLoading] = useState(true); 
  const router = useRouter();

  useEffect(() => {
    const code = searchParams.get('code'); 
    // $1.log(code)

    const expected = sessionStorage.getItem('oauthState');
    sessionStorage.removeItem('oauthState');

    if (code && expected && searchParams.get('state') === expected) {
      axios
        .post(`/api/register/intra-42/`, { code }) 
        .then((response) => {
          // $1.log('OAuth successful:', response.data);
          window.localStorage.setItem('accessToken', response.data.access);
          router.push("/dashboard");
        })
        .catch((error) => {
          message.error(error.response?.data?.error || 'Signing in with 42 failed.');
          router.push('/signin');
         
        })
        .finally(() => {
          setLoading(false);  
        });
    } else {
   
      router.push('/signin');
      setLoading(false); 
    }
  }, [searchParams]); 

  if (loading) {
    return null;  
  }

  return null;  
};

const OAuthCallbackWrapper = () => (
  <Suspense fallback={<div>Loading...</div>}>
    <OAuthCallback />
  </Suspense>
);

export default OAuthCallbackWrapper;