"use client";

import { useState, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import GameStats from "../GameStates";
import LastMatchesCard from "../LastMatchesCard";
import FetchProfileUser from "@/services/fetchProfileUser";
import axios from 'axios';
import { motion } from 'framer-motion';
import { message } from "antd"; 
import { useSelector, useDispatch } from 'react-redux';
import { RootState } from '@/store/store'; 
import { PinContainer } from "@/components/3d-pin";
import Achievements from "../../components/ach"
import { MdBlockFlipped } from "react-icons/md";
import { TbLockOpen2 } from "react-icons/tb";
import { FaUserPlus } from 'react-icons/fa'
import { FaTimes } from 'react-icons/fa';
import { FaComment } from 'react-icons/fa';
import { CiCircleRemove } from "react-icons/ci";




interface profileData {
  username: string;
  full_name: string;
  picture: string;
  level: number;
  win: number;
  loss: number;
  total_match: number;
  last_match?: string;
  id? : number;
  level_percentage?: number;
}
const ProfilePage = () => {
  const friendId = decodeURIComponent(useParams<{ friendId: string }>().friendId);
  const { unreadCount } = useSelector((state: RootState) => state.notifications);
  const profileState = useSelector((state: RootState) => state.profile);
  const router = useRouter();
  const [error, setError] = useState(false);
  const [loading, setLoading] = useState(true);
  const [profileData, setProfileData] = useState<profileData>({ username: "", full_name: "", picture: "", level: 0, win: 0, loss: 0, total_match: 0 ,id:0,level_percentage:0});
  const [friendStatus, setFriendStatus] = useState("not_friends");
  const [blockStatus, setBlockStatus] = useState(false);
  const [listFriends, setListFriends] = useState([]);

  const isUser = (user: string) => profileState.username === user;
  const checkIsBloked = async () => {
    const token = localStorage.getItem("accessToken");
    if (!token || !profileData.username) {
      message.error("Invalid token or username.");
      return;
    }
    try {
      const res = await axios.get(`/api/friends/status/?username=${friendId}`, {
        headers: { 'Authorization': `Bearer ${localStorage.getItem("accessToken")}` },
      });
      if (res.data.success) {
        const { is_blocked,blocked_by } = res.data.success;
        if (is_blocked)
        {
          if (blocked_by !== profileState.username)
            {
              message.error("you can't do this action");
              router.push("/dashboard");
              return true;
            }
        }
      }
      return false;
    }
    catch (error:any) {
      router.push("/dashboard");
    }
  }

  useEffect(() => {
    const token = localStorage.getItem("accessToken");
    if (!token) {
      setError(true);
      setLoading(false);
      return;
    }

    const getProfileData = async () => {
      try {
        const data = await FetchProfileUser(token, friendId);
        if (!data) return router.push("/dashboard");
        if (isUser(data.account.username)) return router.push("/dashboard");
        setProfileData(data.account);
        setListFriends(data.details?.friends || []);
        setError(false);
      } catch (err:any) {
        setError(true);
      } finally {
        setLoading(false);
      }
    };

    const checkFriendAndBlockStatus = async () => {
      try {
        const response = await axios.get(`/api/friends/status/?username=${friendId}`, {
          headers: { 'Authorization': `Bearer ${localStorage.getItem("accessToken")}` },
        });

        if (response.data.success) {
          const { is_friends, on_request, invite_me, is_blocked,blocked_by } = response.data.success;
          if (is_blocked)
          {
            if (blocked_by !== profileState.username)
              router.push("/dashboard");
          }
            
          setFriendStatus(is_friends ? "friends" : on_request ? "pending" : invite_me ? "invited" : "not_friends");
          if (is_blocked)
            setFriendStatus("friends");
          setBlockStatus(is_blocked);
        }
      } catch (error:any) {
        const errorMessage = error.response ? error.response.data.error : error.message;
        message.error(errorMessage);
        router.push("/dashboard");
      }
    };

    if (profileState.username !== friendId) getProfileData().then(() => checkFriendAndBlockStatus());
    else router.push("/dashboard");
  }, [friendId, unreadCount,blockStatus]);

  const handleSendFriendRequest = async () => {
    const token = localStorage.getItem("accessToken");
    if (!token || !profileData.username) {
      message.error("Invalid token or username.");
      return;
    }

    try {
      const response = await axios.post(`/api/friends/request/`, {
        username: profileData.username,
      }, {
        headers: { 'Authorization': `Bearer ${token}` },
      });

      if (response.data.success) {
        message.success("Friend request sent successfully!");
        setFriendStatus("pending");
      }
    } catch (error:any) {
      const errorMessage = error.response ? error.response.data.error : error.message;
      message.error(errorMessage);
      // // $1.log("Error sending friend request:", errorMessage);
    }
  };

  const handleAcceptFriendRequest = async () => {
    try {
      await axios.post(`/api/friends/accept/`, { username: profileData.username }, {
        headers: { 'Authorization': `Bearer ${localStorage.getItem("accessToken")}` },
      });
      message.success("You are now friends!");
      setFriendStatus("friends");
    } catch (error:any) {
      message.error(error.response?.data?.error || error.message);
    }
  };

  const handleCancelFriendRequest = async () => {
    const token = localStorage.getItem("accessToken");
    if (!token || !profileData.username) {
      message.error("Invalid token or username.");
      return;
    }

    try {
      const response = await axios.post(`/api/friends/decline/`, {
        username: profileData.username,
      }, {
        headers: { 'Authorization': `Bearer ${token}` },
      });

      if (response.data.success) {
        message.success("Friend request removed.");
        setFriendStatus("not_friends");
      }
    } catch (error:any) {
      const errorMessage = error.response ? error.response.data.error : error.message;
      message.error(errorMessage);
    
    }
  };

  const handleBlockUser = async () => {
    const token = localStorage.getItem("accessToken");
    if (!token || !profileData.username) {
      message.error("Invalid token or username.");
      return;
    }
    const isBlocked = await checkIsBloked();
    if (isBlocked)
      return;

    try {
      const response = await axios.post(`/api/friends/block/`, {
        username: profileData.username,
      }, {
        headers: { 'Authorization': `Bearer ${token}` },
      });

      if (response.data.success) {
        message.success("User has been blocked successfully!");
        setBlockStatus(true);
      }
    } catch (error:any) {
      const errorMessage = error.response ? error.response.data.error : error.message;
      message.error(errorMessage);
    }
  };

  const handleUnblockUser = async () => {
    const token = localStorage.getItem("accessToken");
    if (!token || !profileData.username) {
      message.error("Invalid token or username.");
      return;
    }

    try {
      const response = await axios.post(`/api/friends/unblock/`, {
        username: profileData.username,
      }, {
        headers: { 'Authorization': `Bearer ${token}` },
      });

      if (response.data.success) {
        message.success("User has been unblocked successfully!");
        setBlockStatus(false);
      }
    } catch (error:any) {
      const errorMessage = error.response ? error.response.data.error : error.message;
      message.error(errorMessage);

    }
  };
  const handleRemoveFriend = async () => {
    const token = localStorage.getItem("accessToken");
    if (!token || !profileData.username) {
      message.error("Invalid token or username.");
      return;
    }
    const isBlocked = await checkIsBloked();
    if (isBlocked)
      return;
    try {
      const response = await axios.post(`/api/friends/delete/`, {
        username: profileData.username,
      }, {
        headers: { 'Authorization': `Bearer ${token}` },
      });

      if (response.data.success) {
        message.success("User has been removed successfully!");
        setFriendStatus("not_friends");
      }
    } catch (error:any) {
      const errorMessage = error.response ? error.response.data.error : error.message;
      message.error(errorMessage);
    }
  };

  return (
    <div className="min-h-full">
      <div className="py-6 px-3 md:py-12 md:px-6 w-full flex">
        <div className="w-full">
          <motion.div className="relative mx-auto bg-brand-panel rounded-2xl shadow-lg overflow-hidden">
            <PinContainer className="w-full object-cover" title={profileData.username} href={profileData.username}>
              <div className="w-full h-56 bg-gradient-to-r from-cyan-600 via-blue-700 to-purple-700" />
            </PinContainer>
            <div className="p-4 pt-0">
              <div className="flex items-center">
                <img
                  className="w-24 h-24 rounded-full border-4 border-white absolute top-44 left- z-[88] bg-gradient-to-r from-purple-400 via-pink-500 to-red-500 p-1 shadow-lg hover:shadow-xl transition-shadow duration-300 ease-in-out"
                  src={profileData.picture}
                  alt="Avatar"
                />
                <div className="">
                  <h2 className="text-2xl font-semibold text-white">{profileData.full_name}</h2>
                  <p className="text-gray-300">@{profileData.username}</p>
                </div>
              </div>
              <div className="mt-6">
                <header className="mt-6">
                  <h3 className="text-white text-sm font-semibold text-center sm:text-left">Level Progress</h3>
                  <div className="relative bg-brand-track rounded-full h-6 w-full overflow-hidden mt-2">
                    <motion.div
                      className="h-full bg-gradient-to-r from-blue-400 via-blue-500 to-blue-600 rounded-full shadow-md"
                      style={{ width: `${profileData?.level_percentage}%` }}
                      initial={{ width: '0%' }}
                      animate={{ width: `${profileData?.level_percentage}%` }}
                      transition={{ duration: 1.5, ease: 'easeInOut' }}
                    />
                    <motion.div
                      className="absolute top-0 left-0 text-sm font-bold text-white"
                      style={{  transform: `translateX(${(profileData?.level_percentage ?? 0) - 5}%)`}}
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      transition={{ duration: 1.5, ease: 'easeInOut' }}
                    >
                      {profileData?.level_percentage} %
                    </motion.div>
                  </div>
                  <motion.p
                    className="text-gray-400 text-sm mt-2 text-center sm:text-left"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: 1.5, duration: 0.5 }}
                  >
                    {profileData?.level} level
                  </motion.p>
                </header>
              </div>
             
              <div className="mt-4 flex flex-col sm:flex-row justify-around gap-4">
                <button
                  hidden={friendStatus !== "friends" || blockStatus}
                  onClick={() => router.push(`/chat?with=${profileData.username}`)}
                  className="flex items-center justify-center py-3 px-5 bg-green-600 text-white text-lg font-semibold rounded-xl hover:bg-green-700 active:bg-green-800 focus:outline-none focus:ring-2 focus:ring-green-500 focus:ring-offset-2 transition-all duration-300 ease-in-out"
                >
                  <FaComment className="mr-2 text-xl" />  {/* Add chat icon with margin */}
                  Chat Now
                </button>
                {friendStatus === "not_friends" && (
                  <button
                  className="flex items-center justify-center py-3 px-5 bg-violet-600 text-white text-lg font-semibold rounded-xl hover:bg-violet-700 active:bg-blue-800 focus:outline-none focus:ring-2 focus:ring-violet-500 focus:ring-offset-2 transition-all duration-300 ease-in-out"
                  onClick={handleSendFriendRequest}
                >
                  <FaUserPlus className="mr-2 text-xl" /> {/* Icon with margin */}
                  Send Request
                </button>
                )}
                {friendStatus === "invited" && (
                  <>
                    <button onClick={handleAcceptFriendRequest} className="py-3 px-5 bg-violet-600 text-white text-lg font-semibold rounded-xl hover:bg-violet-700">
                      Accept Request
                    </button>
                    <button onClick={handleCancelFriendRequest} className="py-3 px-5 bg-red-600 text-white text-lg font-semibold rounded-xl hover:bg-red-700">
                      Decline
                    </button>
                  </>
                )}
                {friendStatus === "pending" && (
                  <>
                  <button
            className="flex items-center justify-center py-3 px-5 bg-red-600 text-white text-lg font-semibold rounded-xl hover:bg-red-700 active:bg-red-800 focus:outline-none focus:ring-2 focus:ring-red-500 focus:ring-offset-2 transition-all duration-300 ease-in-out"
            onClick={handleCancelFriendRequest}
          >
            <FaTimes className="mr-2 text-xl" />
            Cancel Request
          </button>

                  </>
                )}
                {friendStatus === "friends" && (
                  <>
                    {blockStatus ? (
                      <button
                      onClick={handleUnblockUser}
                      className="flex items-center justify-center py-3 px-5 bg-yellow-600 text-white text-lg font-semibold rounded-xl hover:bg-yellow-700 active:bg-yellow-800 focus:outline-none focus:ring-2 focus:ring-yellow-500 focus:ring-offset-2 transition-all duration-300 ease-in-out transform "
                    >
                      <TbLockOpen2 className="mr-2 text-xl" />
                      Unblock
                    </button>
                    
                    ) : (
                      <div className="flex gap-x-4">
                          <button
                onClick={handleBlockUser}
                className="flex items-center justify-center py-3 px-5 bg-red-600 text-white text-lg font-semibold rounded-xl hover:bg-red-700 active:bg-red-800 focus:outline-none focus:ring-2 focus:ring-red-500 focus:ring-offset-2 transition-all duration-300 ease-in-out transform "
              >
                <MdBlockFlipped className="mr-2 text-xl" />
                Block
              </button>
                          <button
                onClick={handleRemoveFriend}
                className="flex items-center justify-center py-3 px-5 bg-violet-600 text-white text-lg font-semibold rounded-xl hover:bg-slate-700 active:bg-slate-800 focus:outline-none focus:ring-2  focus:ring-offset-2 transition-all duration-300 ease-in-out transform "
              >
                <CiCircleRemove className="mr-2 text-xl" />
                Remove
              </button>
    </div>
                    )}
                  </>
                )}
              </div>


            </div>
          </motion.div>
          <div className="flex gap-3 flex-col">
            <GameStats
              level={profileData?.level}
              loss={profileData.loss}
              matches={profileData.total_match}
              win={profileData.win}
              isUser={friendId}
              last_match= {profileData.last_match}
            />
           {
            profileData.id &&  <LastMatchesCard userId={profileData.id} />
           }
          </div>
        </div>
        {/* <Achievements /> */}
      </div>
    </div>
  );
};

export default ProfilePage;