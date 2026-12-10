import "./Home.css";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/useAuth";
import { useChat } from "../hooks/useChat";
import MessageList from "./MessageList";
import ChatInput from "./ChatInput";

const ChatScreen = () => {
  const { user, logout, expireSession } = useAuth();
  const navigate = useNavigate();
  const goToSignup = () => navigate("/auth", { state: { reason: "limit" } });
  const chat = useChat({
    user,
    onSignupRequired: goToSignup,
    onSessionExpired: () => {
      expireSession();
      navigate("/auth", { state: { reason: "expired" } });
    },
  });

  return (
    <div className="chat-container">
      <div className="header">
        <span className="title">Aditya's Chatbot</span>
        <div className="header-actions">
          {chat.promptsLeft !== null && (
            <span className="quota">
              {chat.promptsLeft} {user ? "left today" : "free prompts left"}
            </span>
          )}
          {user ? (
            <>
              <span className="user-email">{user.email}</span>
              <button className="link-btn" onClick={logout}>Log out</button>
            </>
          ) : (
            <Link className="link-btn primary" to="/auth">Sign in</Link>
          )}
        </div>
      </div>
      <MessageList messages={chat.messages} loading={chat.loading} />
      <ChatInput
        onSend={chat.sendMessage}
        disabled={chat.loading}
        canAttach={Boolean(user)}
        file={chat.file}
        onAttach={chat.attachFile}
        onClearFile={chat.clearFile}
        notice={chat.notice}
      />
    </div>
  );
};

// Re-mount the chat whenever the identity changes so guest and user state never mix.
const Home = () => {
  const { user } = useAuth();
  return <ChatScreen key={user?.email ?? "guest"} />;
};

export default Home;
