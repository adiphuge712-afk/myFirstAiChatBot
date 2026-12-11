import { useRef, useState } from "react";

const ACCEPTED_FILES =
  ".pdf,.docx,.txt,.md,.csv,.json,.xml,.yml,.yaml,.log,.sql,.html,.css,.js,.jsx,.ts,.py,.java,.c,.cpp,.go,.rs,.sh,.properties";

const ChatInput = ({ onSend, disabled, canAttach, file, onAttach, onClearFile, notice }) => {
  const [input, setInput] = useState("");
  const fileRef = useRef(null);

  const submit = () => {
    onSend(input);
    setInput("");
  };

  const pick = (e) => {
    const selected = e.target.files?.[0];
    if (selected) onAttach(selected);
    e.target.value = "";
  };

  return (
    <div className="input-area">
      {notice && <div className="input-notice">{notice}</div>}
      {file && (
        <div className="file-chip">
          📎 {file.name}
          <button type="button" aria-label="Remove file" onClick={onClearFile}>
            ×
          </button>
        </div>
      )}
      <div className="input-box">
        <input ref={fileRef} type="file" accept={ACCEPTED_FILES} hidden onChange={pick} />
        <button
          type="button"
          className="icon-btn"
          disabled={!canAttach || disabled}
          title={canAttach ? "Attach a PDF, Word or text file" : "Sign in to attach files"}
          aria-label="Attach file"
          onClick={() => fileRef.current?.click()}
        >
          +
        </button>
        <input
          type="text"
          placeholder="Message Aditya's Chatbot"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && submit()}
        />
        <button type="button" className="send-btn" aria-label="Send message" onClick={submit} disabled={disabled}>
          {disabled ? "…" : "↑"}
        </button>
      </div>
    </div>
  );
};

export default ChatInput;
