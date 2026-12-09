
import { useContext, useEffect, useRef, useState } from 'react';
import axiosInstance from '../../services/api';
import { AuthContext } from '../../context/AuthContext';
import { SocketContext } from '../../context/SocketContext';

const ChatWindow = ({ selectedConversation }) => {
  const { user } = useContext(AuthContext);
  const { socket } = useContext(SocketContext);

  const [messages, setMessages] = useState([]);
  const [newMessage, setNewMessage] = useState('');
  const messagesEndRef = useRef(null);

  // Fetch messages when a conversation is selected
  useEffect(() => {
    if (!selectedConversation) {
      setMessages([]);
      return;
    }

    const getMessages = async () => {
      try {
        const res = await axiosInstance.get(
          `/messages/${selectedConversation._id}`
        );

        setMessages(res.data);
      } catch (error) {
        console.error(
          'Error fetching messages:',
          error.response?.data || error.message
        );
      }
    };

    getMessages();
  }, [selectedConversation]);

  // Listen for incoming messages
  useEffect(() => {
    if (!socket || !selectedConversation || !user) return;

    socket.emit('joinConversation', selectedConversation._id);

    const handleReceiveMessage = (message) => {
      if (
        message.conversationId === selectedConversation._id &&
        message.sender._id !== user._id
      ) {
        setMessages((prev) => [...prev, message]);
      }
    };

    socket.on('receiveMessage', handleReceiveMessage);

    return () => {
      socket.off('receiveMessage', handleReceiveMessage);
    };
  }, [socket, selectedConversation, user]);

  // Automatically scroll to the latest message
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Send a message
  const handleSend = async () => {
    if (!newMessage.trim() || !selectedConversation) return;

    try {
      const res = await axiosInstance.post('/messages', {
        conversationId: selectedConversation._id,
        content: newMessage.trim(),
      });

      setMessages((prev) => [...prev, res.data]);
      setNewMessage('');

      socket?.emit('sendMessage', res.data);
    } catch (error) {
      console.error(
        'Message sending failed:',
        error.response?.data || error.message
      );
    }
  };

  // Send message when Enter is pressed
  const handleKeyDown = (e) => {
    if (e.key === 'Enter') {
      handleSend();
    }
  };

  // Find the other participant
  const getOtherParticipant = () => {
    return selectedConversation?.participants.find(
      (p) => p._id !== user?._id
    );
  };

  if (!selectedConversation) {
    return (
      <div className="chat-window empty">
        <div className="empty-chat">
          <h3>Welcome to Chat App</h3>
          <p>Select a conversation or search for a user to start chatting</p>
        </div>
      </div>
    );
  }

  const otherParticipant = getOtherParticipant();

  return (
    <div className="chat-window">
      <div className="chat-header">
        <div className="avatar">
          {otherParticipant?.username?.[0]?.toUpperCase()}
        </div>

        <span>{otherParticipant?.username}</span>
      </div>

      <div className="messages-container">
        {messages.map((msg) => (
          <div
            key={msg._id}
            className={`message ${
              msg.sender._id === user?._id ? 'sent' : 'received'
            }`}
          >
            <p>{msg.content}</p>

            <span className="message-time">
              {new Date(msg.createdAt).toLocaleTimeString([], {
                hour: '2-digit',
                minute: '2-digit',
              })}
            </span>
          </div>
        ))}

        <div ref={messagesEndRef} />
      </div>

      <div className="message-input">
        <input
          type="text"
          placeholder="Type a message..."
          value={newMessage}
          onChange={(e) => setNewMessage(e.target.value)}
          onKeyDown={handleKeyDown}
        />

        <button onClick={handleSend}>Send</button>
      </div>
    </div>
  );
};

export default ChatWindow;
