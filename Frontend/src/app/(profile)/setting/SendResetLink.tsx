'use client'

import { useEffect, useState } from 'react'
import { getFeatures } from '@/utils/features'
import { useRouter } from 'next/navigation'
import axios from 'axios'
import {message} from 'antd'

interface SendResetLinkProps {
  email: string
}

export default function SendResetLink({ email }: SendResetLinkProps) {
  const [loading, setLoading] = useState(false)
  const [available, setAvailable] = useState(false)

  useEffect(() => {
    getFeatures().then((f) => setAvailable(f.email))
  }, [])
  const router = useRouter()

  const sendResetLink = async () => {
    setLoading(true)
    try {
      const response = await axios.post(
        `/api/secure/request-password-reset/`,
        { email }
      )
      
     message.success(response?.data?.message);
    } catch (error: any) {
      message.error(error?.response?.data?.error || 'The reset link could not be sent.')
      // $1.error('Error sending reset link:', error)
    } finally {
      setLoading(false)
    }
  }

  if (!available) return null

  return (
    <div>
        <h3 className='text-gray-300'>Forgot your password?</h3>
        <button
        onClick={sendResetLink}
        disabled={loading}
        className={`w-full py-2 mt-3 px-4 rounded-md text-white font-semibold transition-colors ${
            loading
            ? 'bg-blue-400 cursor-not-allowed'
            : 'bg-violet-600 hover:bg-violet-700'
        }`}
        >
        {loading ? 'Sending...' : 'Send Reset Link'}
        </button>
    </div>
  )
}

