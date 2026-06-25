// app/page.jsx
"use client";

import { Container, Button, Offcanvas } from "react-bootstrap";
import Sidebar from "../components/Sidebar";
import SettingsModal from "../components/SettingsModal";
import MessageNode from "../components/MessageNode";
import ChatInput from "../components/ChatInput";
import { useChat } from "../hooks/useChat";

export default function App() {
  const chat = useChat();
  const activePath = chat.getActivePath();

  return (
    <Container fluid className="p-0 overflow-hidden d-flex" style={{ height: "100dvh" }}>
      {/* DESKTOP SIDEBAR */}
      <div className="d-none d-md-block" style={{ width: "280px" }}>
        <Sidebar
          conversations={chat.conversations}
          activeConversation={chat.activeConversation}
          handleNewChat={chat.handleNewChat}
          loadMessages={chat.loadMessages}
          handleDeleteConversation={chat.handleDeleteConversation}
          setShowSettings={chat.setShowSettings}
          dbToken={chat.settings.dbToken}
          loadMore={() => chat.loadConversations(chat.settings.dbToken, chat.conversations.length)}
          hasMore={chat.hasMoreConv}
          isLoading={chat.isLoadingConv}
        />
      </div>

      {/* MOBILE SIDEBAR (OFFCANVAS) */}
      <Offcanvas show={chat.showMobileMenu} onHide={() => chat.setShowMobileMenu(false)} placement="start" className="bg-dark text-light w-75">
        <Offcanvas.Header closeButton closeVariant="white">
          <Offcanvas.Title>Chats</Offcanvas.Title>
        </Offcanvas.Header>
        <Offcanvas.Body className="p-0">
          <Sidebar
            conversations={chat.conversations}
            activeConversation={chat.activeConversation}
            handleNewChat={chat.handleNewChat}
            loadMessages={chat.loadMessages}
            handleDeleteConversation={chat.handleDeleteConversation}
            setShowSettings={chat.setShowSettings}
            dbToken={chat.settings.dbToken}
            loadMore={() => chat.loadConversations(chat.settings.dbToken, chat.conversations.length)}
            hasMore={chat.hasMoreConv}
            isLoading={chat.isLoadingConv}
          />
        </Offcanvas.Body>
      </Offcanvas>

      <SettingsModal 
        show={chat.showSettings} 
        onHide={() => chat.setShowSettings(false)} 
        settings={chat.settings} 
        setSettings={chat.setSettings} 
        onSave={chat.saveSettings} 
      />

      {/* MAIN CHAT */}
      <div className="d-flex flex-column bg-white h-100 flex-grow-1 position-relative">
        <div className="d-md-none p-2 border-bottom d-flex align-items-center bg-light">
          <Button variant="outline-dark" size="sm" onClick={() => chat.setShowMobileMenu(true)}>
            ☰ Menu
          </Button>
          <span className="ms-3 fw-bold">Chat</span>
        </div>

        {/* MESSAGES AREA */}
        <div className="flex-grow-1 overflow-auto p-3 p-md-4 bg-light">
          {activePath.length === 0 ? (
            <div className="h-100 d-flex justify-content-center align-items-center">
              <h3 className="text-muted">How can I help you today?</h3>
            </div>
          ) : (
            <Container className="px-0" style={{ maxWidth: "800px" }}>
              {activePath.map((msg) => {
                const { siblings, index } = chat.getSiblings(msg.id, msg.parent_id);
                return (
                  <MessageNode
                    key={msg.id}
                    msg={msg}
                    siblings={siblings}
                    index={index}
                    switchBranch={chat.switchBranch}
                    handleCopy={chat.handleCopy}
                    handleBranch={chat.handleBranch}
                    handleRetry={chat.handleRetry}
                    deleteMessage={chat.deleteMessage}
                    modelName={chat.settings.model}
                  />
                );
              })}
              <div ref={chat.endOfMessagesRef} />
            </Container>
          )}
        </div>

        {/* INPUT AREA */}
        <div className="p-3 bg-white border-top">
          <Container className="px-0" style={{ maxWidth: "800px" }}>
            <ChatInput 
              key={chat.activeConversation || 'new-chat'} 
              onSend={(text) => chat.sendMessage(text)} 
            />
          </Container>
        </div>
      </div>
    </Container>
  );
}
