import { useEffect, useRef } from "react";

const MessageList = ({ messages, loading }) => {
  const endRef = useRef(null);

  useEffect(() => {
    endRef.current?.scrollIntoView?.({ behavior: "smooth" });
  }, [messages, loading]);

  return (
    <div className="chat-box">
      {messages.length === 0 && !loading && (
        <div className="empty-state">
          <h2>How can I help you today?</h2>
          <p>Ask me anything to get started.</p>
        </div>
      )}
      {messages.map((msg, i) => (
        <div key={i} className={`message ${msg.sender}`}>
          {msg.attachmentName && <div className="attachment-tag">📎 {msg.attachmentName}</div>}
          {msg.text}
        </div>
      ))}
      {loading && (
        <div className="message bot typing" aria-label="Bot is typing">
          <span />
          <span />
          <span />
        </div>
      )}
      <div ref={endRef} />
    </div>
  );
};

export default MessageList;
