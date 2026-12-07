const {app,BrowserWindow,ipcMain,dialog}=require('electron');
const {autoUpdater}=require('electron-updater');
const fs=require('node:fs'),path=require('node:path');
const {DatabaseSync}=require('node:sqlite');
let db,win;
if(!app.requestSingleInstanceLock()) app.quit(); else {
app.on('second-instance',()=>{if(win){win.show();win.focus()}});
app.whenReady().then(()=>{
 const dir=path.join(app.getPath('appData'),'PCbangManagement');fs.mkdirSync(dir,{recursive:true});
 db=new DatabaseSync(path.join(dir,'records.sqlite'));db.exec('PRAGMA journal_mode=WAL; CREATE TABLE IF NOT EXISTS kv (k TEXT PRIMARY KEY,v TEXT NOT NULL)');
 ipcMain.on('install-update',()=>{if(app.isPackaged)autoUpdater.quitAndInstall(false,true)});
 ipcMain.on('focus-window',()=>{if(win&&!win.isDestroyed()){win.focus();win.webContents.focus()}});
 ipcMain.on('confirm',(e,message)=>{e.returnValue=dialog.showMessageBoxSync(win,{type:'question',message:String(message),buttons:['취소','확인'],defaultId:1,cancelId:0})===1;setTimeout(()=>{if(win&&!win.isDestroyed()){win.focus();win.webContents.focus()}},0)});
 ipcMain.on('version',e=>{e.returnValue=app.getVersion()});
 ipcMain.on('check-update',()=>{if(app.isPackaged)autoUpdater.checkForUpdates().catch(err=>status('업데이트 오류: '+err.message));else status('개발 모드')});
 function status(msg){if(win&&!win.isDestroyed())win.webContents.send('update-status',msg)}
 ipcMain.on('get',(e,k)=>{e.returnValue=db.prepare('SELECT v FROM kv WHERE k=?').get(k)?.v??null});
 ipcMain.on('set',(e,k,v)=>{try{db.prepare('INSERT INTO kv VALUES (?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v').run(k,String(v));e.returnValue=true}catch{e.returnValue=false}});
 ipcMain.handle('folder',async()=>{let r=await dialog.showOpenDialog(win,{properties:['openDirectory','createDirectory']});return r.canceled?null:r.filePaths[0]});
 ipcMain.handle('manual-backup',async(e,folder,payload)=>{const name='PC방관리_수동백업_'+new Date().toISOString().replace(/[:.]/g,'-')+'.json';fs.writeFileSync(path.join(folder,name),payload,{encoding:'utf8',flag:'wx'});});
 ipcMain.handle('backup',async(e,folder,day,retention,payload)=>{if(!/^\d{4}-\d{2}-\d{2}$/.test(day)||![0,30,90,180,365,1095,1825].includes(retention))throw Error('Invalid backup settings');let name='PC방관리_자동백업_'+day+'.json',dest=path.join(folder,name),tmp=dest+'.tmp';fs.writeFileSync(tmp,payload,'utf8');fs.renameSync(tmp,dest);if(retention){let cutoff=new Date(day+'T12:00:00Z');cutoff.setUTCDate(cutoff.getUTCDate()-retention+1);for(let n of fs.readdirSync(folder)){let m=/^PC방관리_자동백업_(\d{4}-\d{2}-\d{2})\.json$/.exec(n);if(m&&m[1]<cutoff.toISOString().slice(0,10))fs.unlinkSync(path.join(folder,n))}}});
 win=new BrowserWindow({width:1400,height:900,autoHideMenuBar:true,webPreferences:{preload:path.join(__dirname,'preload.js'),contextIsolation:true,nodeIntegration:false,sandbox:true}});win.webContents.setWindowOpenHandler(()=>({action:'deny'}));win.webContents.on('will-navigate',e=>e.preventDefault());win.loadFile('index.html');
 if(app.isPackaged){autoUpdater.autoDownload=true;autoUpdater.autoInstallOnAppQuit=true;autoUpdater.on('error',err=>status('업데이트 오류: '+err.message));autoUpdater.on('update-not-available',()=>status('최신 버전입니다.'));autoUpdater.on('update-available',()=>status('새 버전 다운로드 중'));autoUpdater.on('download-progress',p=>status('다운로드 '+Math.round(p.percent)+'%'));autoUpdater.on('update-downloaded',()=>status('다운로드 완료 · 종료 후 적용')); autoUpdater.on('update-downloaded',info=>{const key='update-notified-'+info.version;if(db.prepare('SELECT v FROM kv WHERE k=?').get(key))return;db.prepare('INSERT OR IGNORE INTO kv VALUES (?,?)').run(key,'1');win.webContents.send('update-ready',info.version);});autoUpdater.checkForUpdates().catch(err=>console.error('Update:',err.message));}

 });app.on('window-all-closed',()=>app.quit());}
