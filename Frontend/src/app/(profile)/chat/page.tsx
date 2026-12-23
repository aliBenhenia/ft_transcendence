'use client'

import React, { useEffect, useState, useRef } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { VscSend } from "react-icons/vsc";
import { FaGamepad } from "react-icons/fa";
import Link from 'next/link'
import {message} from 'antd'
import { FaBars } from "react-icons/fa";
import { IoSearchSharp } from "react-icons/io5";
import { useRouter } from 'next/navigation';
import axios from 'axios'


import FetchProfile from '@/services/FetchProfile'

export default function ChatPage() {
  const router = useRouter();
  const [users, setUsers] = useState<any>([])
  const [filteredUsers, setFilteredUsers] = useState<any>([])
  const [messages, setMessages] = useState<any>([])
  const [selectedUser, setSelectedUser] = useState<any>(null)
  const [newMessage, setNewMessage] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [searchQuery, setSearchQuery] = useState('')
  const [status, setStatus] = useState(false)
  const [isSending, setIsSending] = useState(false)
  const [isMenuOpen, setIsMenuOpen] = useState(true)
  const messagesBox = useRef<HTMLDivElement>(null)
  const token = typeof window !== 'undefined' ? localStorage.getItem('accessToken') : null
  const online = useSelector((state: any) => state.notifications.online);
  const newMessageNotification = useSelector((state: any) => state.notifications.notifications);
  useEffect(() => {
     const lastMessage = newMessageNotification[newMessageNotification.length - 1];
        if (lastMessage && lastMessage.subject === 'NEW_MESSAGE') {
           
           if (selectedUser && lastMessage.sender === selectedUser.on_talk) {
             addMessage(lastMessage.sender)
            
           }
        }
    }, [newMessageNotification])

  useEffect(() => {
    if (!token) return
    fetchFriends()
  }, [])

  // The socket was away for a moment: load what may have been missed.
  useEffect(() => {
    const refresh = () => {
      fetchFriends(true)
      if (selectedUser) addMessage(selectedUser.on_talk)
    }
    window.addEventListener('live-resync', refresh)
    return () => window.removeEventListener('live-resync', refresh)
  }, [selectedUser])

  useEffect(() => {
    document.body.dataset.chat = selectedUser?.on_talk || ''
    return () => { document.body.dataset.chat = '' }
  }, [selectedUser])

  // Keep the newest message in view.
  useEffect(() => {
    const box = messagesBox.current
    if (box) box.scrollTop = box.scrollHeight
  }, [messages, loading])

  // A friend came online or left.
  useEffect(() => {
    if (!online?.sender) return
    setUsers((list: any) => list.map((u: any) => u.username === online.sender ? { ...u, online: online.case === 'ONLINE' } : u))
  }, [online])

  // Opened from a profile: /chat?with=username
  useEffect(() => {
    const wanted = new URLSearchParams(window.location.search).get('with')
    const friend = !selectedUser && wanted && users.find((u: any) => u.username === wanted && !u.is_blocked)
    if (friend) fetchMessages(friend.username, false, friend)
  }, [users])

  useEffect(() => {
    const checkUserStatus = async () => {
      if (selectedUser && online.sender === selectedUser.on_talk) {
        try {
          const response = await axios.get(`/api/friends/status/?username=${selectedUser.on_talk}`, {
            headers: { 'Authorization': `Bearer ${localStorage.getItem("accessToken")}` },
          });
          if (response.data.success) {
            const { is_blocked } = response.data.success;
            if (is_blocked) {
              router.push('/dashboard');
            } else {
              setStatus(online.case === 'ONLINE');
            }
          }
        } catch (err) {
          router.push('/dashboard');
        }
      }
    };
    checkUserStatus();
  }, [online, selectedUser])

  useEffect(() => {
    const filtered = users.filter(
      (user:any) =>
        user.is_blocked === false &&
        user.full_name.toLowerCase().includes(searchQuery.toLowerCase())
    )
    setFilteredUsers(filtered);
  }, [searchQuery, users])

  const fetchFriends = async (quiet = false) => {
    if (!token) return
    await FetchProfile(token)// just to check if user authenticated .
    setError(null)
    if (!quiet) setLoading(true)
    try {
      const response = await fetch(`/api/friends/list/`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      })
      const data = await response.json()
      if (!data.vide && data.information) {
       
        const friendsList = data.information; // render the list as it is
        // check if friendsList is an array of objects or is empty
        if (!friendsList || friendsList.length === 0) {
          setError('No friends yet. Search for a player at the top and send a request.')
          return;
        }
        setUsers(friendsList)
      } else {
        setError('No friends yet. Search for a player at the top and send a request.')
      }
    } catch (err:any) {
      setError('Failed to load friends list. Please try again.')
      if (err?.response?.status === 401)
        window.location.href = '/'
    } finally {
      setLoading(false)
    }
  }
  
  const fetchMessages = async (username:any, is_blocked:any, user:any) => {
    if (!token) return
    setError(null)
    setLoading(true)
    try {
      const response = await fetch(`/api/chat/conversation/?account=${username}`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      })
      const data = await response.json()
      if (data.vide === false) {
        setMessages(data.data || [])
        setStatus(data['sender-info'].online)
        setSelectedUser({
          ...data['sender-info'],
          is_blocked,
        })
      } else {
        setMessages([])
        setSelectedUser({
          on_talk: user.username,
          is_blocked,
          picture: user.picture,
          online: data.online,
          full_name: user.full_name,
        })
        setStatus(data.online)
      }
    } catch (err:any) {
      setError('Failed to load messages. Please try again.')
      if (err?.response?.status === 401)
        window.location.href = '/'
    } finally {
      setLoading(false)
      setIsMenuOpen(false)
    }
  }

  const sendMessage = async () => {
    if (!newMessage.trim() || !selectedUser?.on_talk || isSending || !token) return
    if (newMessage.length > 4100)
    {
      message.error('message must be less then 4100');
      return;
    }
    const messagePayload = {
      account: selectedUser.on_talk,
      message: newMessage,
    }

    const newMessageEntry = {
      sender: 'me',
      message: newMessage,
      time: new Date().toISOString(),
    }
  
    setMessages((prevMessages:any) => [...prevMessages, newMessageEntry])
    setNewMessage('')
    setError(null)
    setIsSending(true)

    try {
    
      const response = await fetch(`/api/chat/message/`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(messagePayload),
      })
      const result = await response.json()
      if (!result.success) {
        throw new Error(result.error || 'Error sending message.')
      }
    } catch (err: any) {
      message.error(err?.message || 'Failed to send message. Please try again.')
      setNewMessage(newMessage)
      setMessages((prevMessages:any) => prevMessages.filter((msg:any) => msg !== newMessageEntry))
    } finally {

      setIsSending(false)
    }
  }

  const addMessage = async (username:any) => {
    if (!selectedUser || selectedUser.on_talk !== username || !token) return
    try {
      const response = await fetch(`/api/chat/conversation/?account=${username}`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      })
      const data = await response.json()
      if (!data.vide) {
        setMessages(data.data || [])
      }
    } catch (err) {
    }
  }

  const handleKeyPress = (event:React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter') {
      sendMessage()
    }
  }

  const sendGameRequest = async () => {
    if (!selectedUser?.on_talk || !token) return
    try {
      const response = await fetch(`/api/chat/send_game_invite/`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ to_invite: selectedUser.on_talk }),
      })
      const data = await response.json()
      if (response.ok)
        router.push(`/game/online?room_name=${data.room_name}`)
      if (!data.success) {
        throw new Error(data.error || 'Error sending game request.')
      }
    } catch (err: any) {
        message.error(err?.message || 'Error sending game request.')
    }
  }
  return (
    <div className="flex flex-col h-full bg-gray-900 text-white">
      {/* Header */}
      <header className="bg-slate-800 p-4 flex justify-between items-center shadow-2xl">
        <h1 className="text-2xl font-bold">Ping pong Chat</h1>
        <button
          onClick={() => setIsMenuOpen(!isMenuOpen)}
          aria-label="Friends list"
          className="md:hidden bg-gray-700 p-2 rounded-full focus:outline-none focus:ring-2 focus:ring-violet-500"
        >
          <FaBars />
        </button>
      </header>

      <div className="flex-1 flex overflow-hidden ">
        {/* Sidebar */}
        <aside className={`w-full md:w-80 bg-slate-700 overflow-y-auto transition-all duration-300 ease-in-out ${isMenuOpen ? 'block' : 'hidden'} md:block`}>
          <div className="p-4">
            <div className="relative">
              <input
                type="text"
                placeholder="Search friends..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full px-4 py-2 rounded-full bg-gray-700 text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-violet-500"
              />
              <IoSearchSharp className="h-5 w-5 absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400" />
            </div>
          </div>
          {error && <div className={`p-4 text-sm ${error.startsWith("No friends") ? "text-gray-400" : "text-red-400"}`}>{error}</div>}
          <ul className="space-y-2 p-4">
            {filteredUsers?.map((user:any) => (
              <li key={user.username}>
                <button
                  onClick={() => fetchMessages(user.username, user.is_blocked, user)}
                  className={`w-full flex items-center space-x-3 p-3 rounded-lg transition-colors ${
                    selectedUser?.on_talk === user.username ? 'bg-violet-600' : 'hover:bg-gray-700'
                  }`}
                >
                  <div className="relative">
                    <img src={user.picture} alt={user.full_name} className="w-10 h-10 rounded-full" />
                      <span
                        className={`absolute bottom-0 right-0 w-3 h-3 rounded-full border-2 border-gray-800 ${
                          user.online ? 'bg-green-500' : 'bg-gray-500'
                        }`}
                      >
                      </span>
                      <span
                        className={`hidden absolute bottom-0 right-0 w-3 h-3 rounded-full border-2  ${
                          user.online ? 'bg-green-500' : 'bg-gray-500'
                        }`}
                      >
                      </span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">{user.full_name}</p>
                    
                      <p  className="text-xs text-gray-400 font-bold hover:text-slate-200">@{user.username}</p>
                  </div>
                </button>
              </li>
            ))}
          </ul>
        </aside>

        {/* Chat Area */}
        <main className={`flex-1 min-w-0 flex-col bg-gray-900 overflow-hidden ${isMenuOpen ? "hidden md:flex" : "flex"}`}>
          {selectedUser ? (
            <>
              {/* Chat Header */}
              <div className="bg-gray-800 p-4 flex items-center space-x-3 border-b border-gray-700">
                <div className="relative">
                <Link href={`/profile/${selectedUser.on_talk}`}>
                  <img src={selectedUser.picture} alt={selectedUser.full_name} className="w-10 h-10 rounded-full" />
                </Link>
                  <span
                    className={`absolute bottom-0 right-0 w-3 h-3 rounded-full border-2 border-gray-800 ${
                      status ? 'bg-green-500' : 'bg-gray-500'
                    }`}
                  ></span>
                  <span
                    className={`hidden absolute bottom-0 right-0 w-3 h-3 rounded-full border-2  ${
                      status ? 'bg-green-500' : 'bg-gray-500'
                    }`}
                  ></span>
                </div>
                <div>
                  <h2 className="text-lg font-semibold">{selectedUser.full_name}</h2>
                  <p className="text-sm text-gray-400">{status ? 'Online' : 'Offline'}</p>
                </div>
              </div>

              {/* Messages */}
              <div ref={messagesBox} className="flex-1 overflow-y-auto p-4 space-y-4">
                {loading ? (
                  <div className="flex justify-center items-center h-full">
                    <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-violet-500"></div>
                  </div>
                ) : messages.length === 0 ? (
                  <div className="text-center text-gray-500">No messages yet. Start a conversation!</div>
                ) : (
                  messages.map((msg:any, index:number) => (
                    <div
                      key={index}
                      className={`flex break-all ${msg.sender !== selectedUser.on_talk ? 'justify-end' : 'justify-start'}`}
                    >
                      <div
                        className={`max-w-xs sm:max-w-sm md:max-w-md lg:max-w-lg xl:max-w-xl px-4 py-2 rounded-lg ${
                          msg.sender !== selectedUser.on_talk
                            ? 'bg-violet-600 text-white'
                            : 'bg-gray-700 text-gray-200'
                        }`}
                      >
                        <p className="break-words">{msg.message}</p>
                        <p className="text-xs mt-1 opacity-70">
                          {new Date(msg.time).toLocaleString()}
                        </p>
                      </div>
                    </div>
                  ))
                )}
              </div>

              {/* Message Input */}
              <div className="bg-gray-800 p-4 border-t border-gray-700">
                <div className="flex items-center space-x-2">
                  <input
                    type="text"
                    value={newMessage}
                    onChange={(e) => setNewMessage(e.target.value)}
                    onKeyDown={handleKeyPress}
                    placeholder="Type your message..."
                    className="flex-1 min-w-0 px-4 py-2 rounded-full bg-gray-700 text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-violet-500"
                  />
                  <button 
                    onClick={sendMessage}
                    aria-label="Send"
                    disabled={loading || !newMessage.trim() || isSending}
                    className="px-4 py-2 bg-violet-600 text-white rounded-full hover:bg-violet-700 focus:outline-none focus:ring-2 focus:ring-violet-500 focus:ring-offset-2 disabled:opacity-50 transition-colors duration-200"
                  >
                    {isSending ? (
                      <div className="animate-spin rounded-full h-5 w-5 border-t-2 border-b-2 border-white"></div>
                    ) : (
                      <VscSend />
                    )}
                  </button>
                  <button
                  onClick={sendGameRequest}
                  title="Invite to a game"
                  aria-label="Invite to a game"
                  className="p-2 bg-gray-700 rounded-full hover:bg-gray-600 focus:outline-none focus:ring-2 focus:ring-violet-500">
                    <FaGamepad />
                  </button>
                </div>
                {error && <div className="text-red-500 mt-2">{error}</div>}
              </div>
            </>
          ) : (
            <div className="flex-1 flex items-center justify-center">
              <p className="text-gray-500 text-lg">Select a friend to start chatting</p>
            </div>
          )}
        </main>
      </div>
    </div>
  )
}

