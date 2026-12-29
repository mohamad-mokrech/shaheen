const { contextBridge, ipcRenderer } = require('electron');
const calls = ['submit', 'draft', 'heard', 'stop', 'answer', 'settings', 'save', 'hide', 'size', 'cursor', 'agents', 'link', 'signIn', 'signInCancel', 'signOut', 'models', 'earHas', 'earLoad', 'earHear', 'earTake'];
contextBridge.exposeInMainWorld('shaheen', { ...Object.fromEntries(calls.map((c) => [c, (a) => ipcRenderer.invoke(c, a)])), onUi: (f) => ipcRenderer.on('ui', (_, m) => f(m)), onDraw: (f) => ipcRenderer.on('draw', (_, m) => f(m)) });
