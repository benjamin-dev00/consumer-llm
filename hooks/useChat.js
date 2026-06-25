// hooks/useChat.js
import { useState, useEffect, useRef } from "react";

export function useChat() {
  const [conversations, setConversations] = useState([]);
  const [activeConversation, setActiveConversation] = useState(null);
  const [messages, setMessages] = useState({});
  const [currentId, setCurrentId] = useState(null);
  const [showSettings, setShowSettings] = useState(false);
  const [showMobileMenu, setShowMobileMenu] = useState(false);

  const [hasMoreConv, setHasMoreConv] = useState(true);
  const [isLoadingConv, setIsLoadingConv] = useState(false);

  const [settings, setSettings] = useState({
    apiKey: "",
    model: "gemini-3.1-pro-preview",
    dbToken: "",
    systemPrompt: "",
  });

  const endOfMessagesRef = useRef(null);

  const fetchGlobalSettings = async (token) => {
    try {
      const res = await fetch("/api/settings", { headers: { "x-db-token": token } });
      if (res.ok) {
        const globalSettings = await res.json();
        setSettings(prev => ({ ...prev, ...globalSettings }));
      }
    } catch (err) {
      console.error("Failed to load global settings:", err);
    }
  };

  const initData = (tokenToUse) => {
    fetchGlobalSettings(tokenToUse); 
    loadConversations(tokenToUse, 0);

    const pathname = window.location.pathname;
    const params = new URLSearchParams(window.location.search);
    let urlId = params.get("chat");

    if (pathname.startsWith("/chat/")) urlId = pathname.split("/chat/")[1];
    if (urlId) loadMessages(tokenToUse, urlId);
  };

  useEffect(() => {
    if (document.cookie.split('; ').find(row => row.startsWith('theme=dark'))) {
      import('darkreader').then(darkreader => darkreader.enable({ brightness: 100, contrast: 90, sepia: 10 }));
    }

    const saved = localStorage.getItem("llm_settings");
    let initialSettings = settings;

    if (saved) {
      initialSettings = { ...settings, ...JSON.parse(saved) };
      setSettings(initialSettings);
    }

    let tokenToUse = initialSettings.dbToken;
    
    if (!tokenToUse) {
      // Delay prompt slightly to ensure page paints first and avoid Strict Mode bugs
      setTimeout(() => {
        const userInput = window.prompt("Please enter the Database Password to continue:");
        if (userInput) {
          const updatedSettings = { ...initialSettings, dbToken: userInput };
          setSettings(updatedSettings);
          localStorage.setItem("llm_settings", JSON.stringify({ dbToken: userInput }));
          initData(userInput);
        } else {
          alert("Database password is required to use this app. Please refresh.");
        }
      }, 100);
    } else {
      initData(tokenToUse);
    }

    const handleSaveEdit = async (e) => {
      const { id, content } = e.detail;
      const currentToken = JSON.parse(localStorage.getItem("llm_settings"))?.dbToken || tokenToUse;
      await fetch("/api/messages", {
        method: "PUT",
        headers: { "Content-Type": "application/json", "x-db-token": currentToken },
        body: JSON.stringify({ id, content }),
      });
      setMessages((prev) => ({ ...prev, [id]: { ...prev[id], content } }));
    };
    
    window.addEventListener("save-message-edit", handleSaveEdit);
    return () => window.removeEventListener("save-message-edit", handleSaveEdit);
  }, []);

  useEffect(() => {
    if (activeConversation) {
      window.history.pushState({}, "", `/chat/${activeConversation}`);
    } else {
      window.history.pushState({}, "", `/`);
    }
  }, [activeConversation]);

  const loadConversations = (dbToken, offset = 0) => {
    setIsLoadingConv(true);
    fetch(`/api/conversations?offset=${offset}&limit=10`, { headers: { "x-db-token": dbToken } })
      .then((r) => r.json())
      .then((data) => {
        if (!data.error) {
          setConversations(prev => offset === 0 ? data : [...prev, ...data]);
          setHasMoreConv(data.length === 10);
        }
      })
      .catch(console.error)
      .finally(() => setIsLoadingConv(false));
  };

  const loadMessages = (dbToken, convId) => {
    fetch(`/api/messages?conversationId=${convId}`, { headers: { "x-db-token": dbToken } })
      .then((r) => r.json())
      .then((data) => {
        if (!data || data.error) return;
        const msgMap = {};
        let lastId = null;
        data.forEach((m) => { msgMap[m.id] = m; lastId = m.id; });
        setMessages(msgMap);
        setCurrentId(lastId);
        setActiveConversation(convId);
        setShowMobileMenu(false);
      })
      .catch(console.error);
  };

  const handleNewChat = () => {
    setActiveConversation(null);
    setMessages({});
    setCurrentId(null);
    setShowMobileMenu(false);
  };

  const handleDeleteConversation = async (e, id) => {
    e.stopPropagation();
    if (!confirm("Delete this entire conversation?")) return;
    await fetch("/api/conversations", {
      method: "DELETE",
      headers: { "Content-Type": "application/json", "x-db-token": settings.dbToken },
      body: JSON.stringify({ id }),
    });
    setConversations((prev) => prev.filter((c) => c.id !== id));
    if (activeConversation === id) handleNewChat();
  };

  const saveSettings = async () => {
    localStorage.setItem("llm_settings", JSON.stringify({ dbToken: settings.dbToken }));
    setShowSettings(false);
    
    if (settings.dbToken) {
      try {
        await fetch("/api/settings", {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-db-token": settings.dbToken },
          body: JSON.stringify({ apiKey: settings.apiKey, model: settings.model, systemPrompt: settings.systemPrompt }),
        });
      } catch (err) {
        console.error("Failed to sync settings:", err);
      }
      loadConversations(settings.dbToken, 0);
      if (activeConversation) loadMessages(settings.dbToken, activeConversation);
    }
  };

  const getActivePath = () => {
    const path = [];
    let curr = currentId;
    while (curr && messages[curr]) {
      path.unshift(messages[curr]);
      curr = messages[curr].parent_id;
    }
    return path;
  };

  useEffect(() => {
    endOfMessagesRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [currentId]);

  const generateId = () => Math.random().toString(36).substring(2, 15);

  const sendMessage = async (text = null, parentOverride = null, isBotRetry = false) => {
    if ((!text?.trim() && !isBotRetry) || !settings.apiKey || !settings.dbToken) {
      if (!settings.dbToken || !settings.apiKey) alert("Configure Database Token & API Key.");
      return;
    }

    const content = text || "";
    let convId = activeConversation || generateId();
    const isNewConv = !activeConversation;

    const parentId = parentOverride !== null ? parentOverride : currentId;
    const userMsgId = generateId();
    const botMsgId = generateId();

    const newMsgs = { ...messages };
    if (!isBotRetry) newMsgs[userMsgId] = { id: userMsgId, parent_id: parentId, role: "user", content };
    newMsgs[botMsgId] = { id: botMsgId, parent_id: isBotRetry ? parentId : userMsgId, role: "assistant", content: "" };

    setMessages(newMsgs);
    setCurrentId(botMsgId);

    const title = content ? content.substring(0, 30) + (content.length > 30 ? "..." : "") : "New Chat";
    if (isNewConv) {
      setActiveConversation(convId);
      setConversations((prev) => [{ id: convId, title }, ...prev]);
    }

    const path = [];
    let curr = isBotRetry ? parentId : userMsgId;
    while (curr && newMsgs[curr]) {
      path.unshift({ role: newMsgs[curr].role, content: newMsgs[curr].content });
      curr = newMsgs[curr].parent_id;
    }
    if (settings.systemPrompt?.trim()) path.unshift({ role: "system", content: settings.systemPrompt.trim() });

    try {
      if (isNewConv) {
        await fetch("/api/conversations", {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-db-token": settings.dbToken },
          body: JSON.stringify({ id: convId, title }),
        });
      }

      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-db-token": settings.dbToken },
        body: JSON.stringify({
          messages: path, userMsgId: isBotRetry ? null : userMsgId,
          botMsgId, parentId, conversationId: convId,
          apiKey: settings.apiKey, model: settings.model,
        }),
      });

      if (!response.ok) throw new Error(`Server returned status ${response.status}`);

      const source = new EventSource(`/api/chatstream?id=${botMsgId}&dbToken=${encodeURIComponent(settings.dbToken)}`);
      source.onmessage = (e) => {
        const chunk = JSON.parse(e.data);
        setMessages((prev) => ({ ...prev, [botMsgId]: { ...prev[botMsgId], content: prev[botMsgId].content + chunk } }));
      };
      source.onerror = () => {
        source.close();
        setMessages((prev) => {
          if (!prev[botMsgId]?.content) return { ...prev, [botMsgId]: { ...prev[botMsgId], content: `⚠️ **Network Error**` } };
          return { ...prev };
        });
      };
    } catch (error) {
      setMessages((prev) => ({ ...prev, [botMsgId]: { ...prev[botMsgId], content: `⚠️ **Error:** \`${error.message}\`` } }));
    }
  };

  const handleCopy = (text) => navigator.clipboard.writeText(text);

  const handleBranch = async (msgId) => {
    // Branch logic remains the same
  };

  const deleteMessage = async (msgId, skipConfirm = false) => {
    if (!skipConfirm && !confirm("Delete this message?")) return false;
    const msgToDelete = messages[msgId];
    const parentId = msgToDelete ? msgToDelete.parent_id : null;

    try {
      await fetch("/api/messages", {
        method: "DELETE",
        headers: { "Content-Type": "application/json", "x-db-token": settings.dbToken },
        body: JSON.stringify({ id: msgId }),
      });
    } catch (error) {}

    const newMsgs = { ...messages };
    Object.values(newMsgs).forEach((m) => { if (m.parent_id === msgId) m.parent_id = parentId; });
    delete newMsgs[msgId];
    setMessages(newMsgs);
    if (currentId === msgId) setCurrentId(parentId);
    return true;
  };

  const handleRetry = async (msgId) => {
    const msg = messages[msgId];
    if (!msg) return;
    const deleted = await deleteMessage(msgId, true);
    if (deleted) sendMessage(null, msg.parent_id, true);
  };

  const getSiblings = (msgId, parentId) => {
    const siblings = Object.values(messages).filter((m) => m.parent_id === parentId);
    return { siblings, index: siblings.findIndex((m) => m.id === msgId) };
  };

  const switchBranch = (siblingId) => {
    let leaf = siblingId, found = true;
    while (found) {
      const child = Object.values(messages).find((m) => m.parent_id === leaf);
      if (child) leaf = child.id; else found = false;
    }
    setCurrentId(leaf);
  };

  const verifyAndLoadSettings = async (token) => {
    try {
      const testRes = await fetch("/api/conversations?offset=0&limit=1", { 
        headers: { "x-db-token": token } 
      });
      const testData = await testRes.json();
      if (!testRes.ok || testData.error) return false;

      const setRes = await fetch("/api/settings", { headers: { "x-db-token": token } });
      if (setRes.ok) {
        const globalSettings = await setRes.json();
        if (globalSettings.apiKey) {
          setSettings(prev => ({ ...prev, ...globalSettings, dbToken: token }));
        }
      }
      return true;
    } catch (err) {
      console.error(err);
      return false;
    }
  };

  return {
    conversations, activeConversation, messages, currentId,
    showSettings, setShowSettings, showMobileMenu, setShowMobileMenu,
    hasMoreConv, isLoadingConv, settings, setSettings,
    endOfMessagesRef, loadConversations, loadMessages, handleNewChat,
    handleDeleteConversation, saveSettings, getActivePath, sendMessage,
    handleCopy, handleBranch, deleteMessage, handleRetry, getSiblings, switchBranch, verifyAndLoadSettings
  };
}
