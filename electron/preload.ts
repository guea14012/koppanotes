import { contextBridge, ipcRenderer } from 'electron'
contextBridge.exposeInMainWorld('api', {
  win: { minimize:()=>ipcRenderer.invoke('win:min'), maximize:()=>ipcRenderer.invoke('win:max'), close:()=>ipcRenderer.invoke('win:close'), isMax:()=>ipcRenderer.invoke('win:ismax') },
  notes: { list:()=>ipcRenderer.invoke('notes:list'), save:(n:unknown)=>ipcRenderer.invoke('notes:save',n), delete:(id:string)=>ipcRenderer.invoke('notes:delete',id) },
  dialog: { export:(name:string)=>ipcRenderer.invoke('dialog:export',name) },
  file: { write:(p:string,d:string)=>ipcRenderer.invoke('file:write',p,d) },
  store: { get:(k:string)=>ipcRenderer.invoke('store:get',k), set:(k:string,v:unknown)=>ipcRenderer.invoke('store:set',k,v) },
  version: ()=>ipcRenderer.invoke('app:version'),
  on: (ch:string,cb:(...a:unknown[])=>void) => { const h=(_:Electron.IpcRendererEvent,...a:unknown[])=>cb(...a); ipcRenderer.on(ch,h); return ()=>ipcRenderer.removeListener(ch,h) },
})
