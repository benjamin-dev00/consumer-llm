// components/SettingsModal.jsx
'use client';

import { useState, useEffect } from 'react';
import { Modal, Form, Button } from 'react-bootstrap';

export default function SettingsModal({ show, onHide, settings, setSettings, onSave }) {
  const [isDark, setIsDark] = useState(false);

  useEffect(() => {
    if (show) {
      import('darkreader').then((darkreader) => {
        setIsDark(darkreader.isEnabled());
      });
    }
  }, [show]);

  const handleDarkModeToggle = async (e) => {
    const enable = e.target.checked;
    setIsDark(enable);
    
    document.cookie = `theme=${enable ? 'dark' : 'light'}; path=/; max-age=31536000`;
    
    const darkreader = await import('darkreader');
    
    if (enable) {
      darkreader.enable({ brightness: 100, contrast: 90, sepia: 10 });
    } else {
      darkreader.disable();
    }
  };

  return (
    <Modal show={show} onHide={onHide} centered backdrop="static" keyboard={false}>
      <Modal.Header closeButton>
        <Modal.Title>设置</Modal.Title>
      </Modal.Header>
      <Modal.Body>
        <Form>
          <Form.Group className="mb-4 d-flex justify-content-between align-items-center">
            <Form.Label className="fw-bold mb-0">深色模式</Form.Label>
            <Form.Check 
              type="switch"
              id="dark-mode-switch"
              checked={isDark}
              onChange={handleDarkModeToggle}
            />
          </Form.Group>
          
          <Form.Group className="mb-3">
            <Form.Label className="fw-bold">API 密钥 (API Key)</Form.Label>
            <Form.Control 
              type="password" 
              placeholder="请输入 API 密钥" 
              value={settings.apiKey || ""} 
              onChange={e => setSettings({...settings, apiKey: e.target.value})} 
            />
          </Form.Group>
          
          <Form.Group className="mb-3">
            <Form.Label className="fw-bold">模型 (Model)</Form.Label>
            <Form.Control 
              type="text" 
              placeholder="例如: gemini-1.5-pro" 
              value={settings.model || ""} 
              onChange={e => setSettings({...settings, model: e.target.value})} 
            />
          </Form.Group>
          
          <Form.Group className="mb-3">
            <Form.Label className="fw-bold">系统提示词 (System Prompt)</Form.Label>
            <Form.Control 
              as="textarea" 
              rows={3} 
              placeholder="你是一个有用的助手。" 
              value={settings.systemPrompt || ""} 
              onChange={e => setSettings({...settings, systemPrompt: e.target.value})} 
            />
          </Form.Group>
        </Form>
      </Modal.Body>
      <Modal.Footer>
        <Button variant="success" onClick={onSave} disabled={!settings.apiKey}>
          保存设置
        </Button>
      </Modal.Footer>
    </Modal>
  );
}
