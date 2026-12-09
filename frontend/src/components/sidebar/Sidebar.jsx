
import { useContext, useEffect, useState } from 'react';
import axios from 'axios';
import { AuthContext } from '../../context/AuthContext';
import { SocketContext } from '../../context/SocketContext';

// Backend URL from Vercel environment variables
const API_URL = import.meta.env.VITE_API_URL;

const api = axios.create({
  baseURL: API_URL,
  withCredentials: true,
});

const Sidebar = ({ selectedConversation, setSelectedConversation }) => {
  const { user, logout } = useContext(AuthContext);
  const { socket, onlineUsers } = useContext(SocketContext);

  const [conversations, setConversations] = useState([]);
  const [search, setSearch] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [loading, setLoading] = useState(false);

  // Fetch conversations
  useEffect(() => {
    const getConversations = async () => {
      try {
        const res = await api.get('/api/conversations');
        setConversations(res.data);
      } catch (error) {
        console.error(
          'Error fetching conversations:',
          error.response?.data || error.message
        );
      }
    };

    getConversations();
  }, []);

  // Listen for incoming messages
  useEffect(() => {
    if (!socket) return;

    const handleReceiveMessage = (message) => {
      setConversations((prev) =>
        prev.map((conv) =>
          conv._id === message.conversationId
            ? { ...conv, lastMessage: message }
            : conv
        )
      );
    };

    socket.on('receiveMessage', handleReceiveMessage);

    return () => {
      socket.off('receiveMessage', handleReceiveMessage);
    };
  }, [socket]);

  // Search users
  const handleSearch = async (e) => {
    e.preventDefault();

    const username = search.trim();

    if (!username) {
      setSearchResults([]);
      return;
    }

    setLoading(true);

    try {
      const res = await api.get('/api/users/search', {
        params: { username },
      });

      setSearchResults(res.data);
    } catch (error) {
      console.error(
        'Error searching users:',
        error.response?.data || error.message
      );
      setSearchResults([]);
    } finally {
      setLoading(false);
    }
  };

  // Start or open a conversation
  const handleSelectUser = async (userId) => {
    try {
      const res = await api.post('/api/conversations', {
        receiverId: userId,
      });

      setSelectedConversation(res.data);

      setSearch('');
      setSearchResults([]);

      setConversations((prev) => {
        const exists = prev.some((conv) => conv._id === res.data._id);

        return exists
          ? prev
          : [res.data, ...prev];
      });
    } catch (error) {
      console.error(
        'Error creating conversation:',
        error.response?.data || error.message
      );
    }
  };

  // Logout
  const handleLogout = async () => {
    try {
      await api.post('/api/users/logout');
      logout();
    } catch (error) {
      console.error(
        'Logout error:',
        error.response?.data || error.message
      );
    }
  };

  // Get the other participant
  const getOtherParticipant = (conversation) => {
    return conversation.participants?.find(
      (participant) => participant._id !== user?._id
    );
  };

  return (
    <div className="sidebar">
      <div className="sidebar-header">
        <div className="sidebar-user">
          <div className="avatar">
            {user?.username?.[0]?.toUpperCase() || '?'}
          </div>
          <span>{user?.username}</span>
        </div>

        <button className="logout-btn" onClick={handleLogout}>
          Logout
        </button>
      </div>

      <form className="search-form" onSubmit={handleSearch}>
        <input
          type="text"
          placeholder="Search users..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />

        <button type="submit" disabled={loading}>
          {loading ? 'Searching...' : 'Go'}
        </button>
      </form>

      {searchResults.length > 0 && (
        <div className="search-results">
          {searchResults.map((u) => (
            <div
              key={u._id}
              className="search-result-item"
              onClick={() => handleSelectUser(u._id)}
            >
              <div className="avatar">
                {u.username?.[0]?.toUpperCase() || '?'}
              </div>

              <span>{u.username}</span>
            </div>
          ))}
        </div>
      )}

      {!loading && search.trim() && searchResults.length === 0 && (
        <div className="search-empty">
          No users found.
        </div>
      )}

      <div className="conversations-list">
        {conversations.map((conv) => {
          const other = getOtherParticipant(conv);

          const isOnline = onlineUsers?.includes(other?._id);

          return (
            <div
              key={conv._id}
              className={`conversation-item ${
                selectedConversation?._id === conv._id ? 'active' : ''
              }`}
              onClick={() => setSelectedConversation(conv)}
            >
              <div className="avatar-wrapper">
                <div className="avatar">
                  {other?.username?.[0]?.toUpperCase() || '?'}
                </div>

                {isOnline && <span className="online-dot" />}
              </div>

              <div className="conv-info">
                <span className="conv-username">
                  {other?.username}
                </span>

                <span className="conv-last-message">
                  {conv.lastMessage?.content || 'Start a conversation'}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default Sidebar;
