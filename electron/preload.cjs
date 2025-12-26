const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("mailgun", {
  send: (payload) => ipcRenderer.invoke("mailgun:send", payload),
});

contextBridge.exposeInMainWorld("secrets", {
  getApiKey: () => ipcRenderer.invoke("secrets:getApiKey"),
  setApiKey: (apiKey) => ipcRenderer.invoke("secrets:setApiKey", apiKey),
  clearApiKey: () => ipcRenderer.invoke("secrets:clearApiKey"),
  getSmtpCreds: () => ipcRenderer.invoke("secrets:getSmtpCreds"),
  setSmtpCreds: (creds) => ipcRenderer.invoke("secrets:setSmtpCreds", creds),
  clearSmtpCreds: () => ipcRenderer.invoke("secrets:clearSmtpCreds"),
});


