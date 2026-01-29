const { app, BrowserWindow, Menu, dialog, shell, ipcMain } = require('electron');
const path = require('path');
const fs = require('fs');

// متغيرات عامة
let mainWindow;
let isDev = process.env.NODE_ENV === 'development';

// إنشاء النافذة الرئيسية
function createMainWindow() {
    mainWindow = new BrowserWindow({
        width: 1400,
        height: 900,
        minWidth: 1200,
        minHeight: 800,
        icon: path.join(__dirname, 'assets', 'icon.png'),
        webPreferences: {
            nodeIntegration: false,
            contextIsolation: true,
            enableRemoteModule: false,
            preload: path.join(__dirname, 'preload.js')
        },
        titleBarStyle: 'default',
        show: false,
        autoHideMenuBar: !isDev
    });

    // تحميل الملف الرئيسي
    mainWindow.loadFile('index.html');

    // إظهار النافذة عند الانتهاء من التحميل
    mainWindow.once('ready-to-show', () => {
        mainWindow.show();
        
        // فتح أدوات المطور في وضع التطوير فقط
        if (isDev) {
            mainWindow.webContents.openDevTools();
        }
    });

    // التعامل مع إغلاق النافذة
    mainWindow.on('closed', () => {
        mainWindow = null;
    });

    // منع التنقل خارج التطبيق
    mainWindow.webContents.on('will-navigate', (event, navigationUrl) => {
        const parsedUrl = new URL(navigationUrl);
        
        if (parsedUrl.origin !== 'file://') {
            event.preventDefault();
            shell.openExternal(navigationUrl);
        }
    });

    // التعامل مع النوافذ الجديدة
    mainWindow.webContents.setWindowOpenHandler(({ url }) => {
        shell.openExternal(url);
        return { action: 'deny' };
    });
}

// إنشاء القائمة
function createMenu() {
    const template = [
        {
            label: 'ملف',
            submenu: [
                {
                    label: 'تصدير البيانات',
                    accelerator: 'CmdOrCtrl+E',
                    click: () => {
                        mainWindow.webContents.send('export-data');
                    }
                },
                {
                    label: 'استيراد البيانات',
                    accelerator: 'CmdOrCtrl+I',
                    click: async () => {
                        const result = await dialog.showOpenDialog(mainWindow, {
                            properties: ['openFile'],
                            filters: [
                                { name: 'JSON Files', extensions: ['json'] }
                            ]
                        });

                        if (!result.canceled && result.filePaths.length > 0) {
                            mainWindow.webContents.send('import-data', result.filePaths[0]);
                        }
                    }
                },
                { type: 'separator' },
                {
                    label: 'خروج',
                    accelerator: process.platform === 'darwin' ? 'Cmd+Q' : 'Ctrl+Q',
                    click: () => {
                        app.quit();
                    }
                }
            ]
        },
        {
            label: 'عرض',
            submenu: [
                {
                    label: 'إعادة تحميل',
                    accelerator: 'CmdOrCtrl+R',
                    click: () => {
                        mainWindow.reload();
                    }
                },
                {
                    label: 'تكبير',
                    accelerator: 'CmdOrCtrl+Plus',
                    click: () => {
                        const currentZoom = mainWindow.webContents.getZoomLevel();
                        mainWindow.webContents.setZoomLevel(currentZoom + 0.5);
                    }
                },
                {
                    label: 'تصغير',
                    accelerator: 'CmdOrCtrl+-',
                    click: () => {
                        const currentZoom = mainWindow.webContents.getZoomLevel();
                        mainWindow.webContents.setZoomLevel(currentZoom - 0.5);
                    }
                },
                {
                    label: 'الحجم الطبيعي',
                    accelerator: 'CmdOrCtrl+0',
                    click: () => {
                        mainWindow.webContents.setZoomLevel(0);
                    }
                },
                { type: 'separator' },
                {
                    label: 'ملء الشاشة',
                    accelerator: 'F11',
                    click: () => {
                        mainWindow.setFullScreen(!mainWindow.isFullScreen());
                    }
                }
            ]
        },
        {
            label: 'مساعدة',
            submenu: [
                {
                    label: 'حول البرنامج',
                    click: () => {
                        mainWindow.webContents.send('show-about');
                    }
                },
                {
                    label: 'زيارة موقع المطور',
                    click: () => {
                        shell.openExternal('https://www.youtube.com/@Techno_flash');
                    }
                }
            ]
        }
    ];

    // إضافة قائمة خاصة بـ macOS
    if (process.platform === 'darwin') {
        template.unshift({
            label: app.getName(),
            submenu: [
                { label: 'حول ' + app.getName(), role: 'about' },
                { type: 'separator' },
                { label: 'إخفاء ' + app.getName(), accelerator: 'Command+H', role: 'hide' },
                { label: 'إخفاء الآخرين', accelerator: 'Command+Shift+H', role: 'hideothers' },
                { label: 'إظهار الكل', role: 'unhide' },
                { type: 'separator' },
                { label: 'خروج', accelerator: 'Command+Q', click: () => app.quit() }
            ]
        });
    }

    const menu = Menu.buildFromTemplate(template);
    Menu.setApplicationMenu(menu);
}

// أحداث التطبيق
app.whenReady().then(() => {
    createMainWindow();
    createMenu();

    app.on('activate', () => {
        if (BrowserWindow.getAllWindows().length === 0) {
            createMainWindow();
        }
    });
});

app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
        app.quit();
    }
});

// التعامل مع الأحداث من العملية المرسلة
ipcMain.handle('save-file', async (event, data, filename) => {
    try {
        const result = await dialog.showSaveDialog(mainWindow, {
            defaultPath: filename,
            filters: [
                { name: 'JSON Files', extensions: ['json'] }
            ]
        });

        if (!result.canceled) {
            fs.writeFileSync(result.filePath, data);
            return { success: true, path: result.filePath };
        }
        return { success: false };
    } catch (error) {
        return { success: false, error: error.message };
    }
});

ipcMain.handle('read-file', async (event, filePath) => {
    try {
        const data = fs.readFileSync(filePath, 'utf8');
        return { success: true, data };
    } catch (error) {
        return { success: false, error: error.message };
    }
});

// طباعة المحتوى
ipcMain.handle('print-content', async (event, content) => {
    const { BrowserWindow, dialog } = require('electron');

    return new Promise(async (resolve) => {
        try {
            // إنشاء نافذة طباعة مرئية
            const printWindow = new BrowserWindow({
                show: true,
                width: 800,
                height: 600,
                title: 'طباعة - اضغط Ctrl+P للطباعة أو أغلق النافذة',
                webPreferences: {
                    nodeIntegration: false,
                    contextIsolation: true
                },
                parent: BrowserWindow.getFocusedWindow(),
                modal: false, // غير modal للسماح بالتنقل
                resizable: true,
                minimizable: true,
                maximizable: true
            });

            // إضافة أزرار التحكم في النافذة
            printWindow.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(`
                <html dir="rtl">
                <head>
                    <meta charset="UTF-8">
                    <title>طباعة</title>
                    <style>
                        body {
                            font-family: Arial, sans-serif;
                            margin: 20px;
                            direction: rtl;
                            background: #f5f5f5;
                        }
                        .print-controls {
                            position: fixed;
                            top: 10px;
                            left: 10px;
                            background: white;
                            padding: 10px;
                            border-radius: 5px;
                            box-shadow: 0 2px 5px rgba(0,0,0,0.2);
                            z-index: 1000;
                        }
                        .print-controls button {
                            background: #007bff;
                            color: white;
                            border: none;
                            padding: 8px 15px;
                            border-radius: 3px;
                            cursor: pointer;
                            margin: 0 5px;
                        }
                        .print-controls button:hover {
                            background: #0056b3;
                        }
                        .content {
                            margin-top: 60px;
                        }
                        @media print {
                            .print-controls { display: none; }
                            .content { margin-top: 0; }
                        }
                    </style>
                </head>
                <body>
                    <div class="print-controls">
                        <button onclick="window.print()">طباعة (Ctrl+P)</button>
                        <button onclick="window.close()">إغلاق</button>
                    </div>
                    <div class="content">
                        ${content}
                    </div>
                    <script>
                        // إضافة اختصار Ctrl+P للطباعة
                        document.addEventListener('keydown', function(e) {
                            if (e.ctrlKey && e.key === 'p') {
                                e.preventDefault();
                                window.print();
                            }
                        });

                        // إغلاق النافذة عند الانتهاء من الطباعة
                        window.addEventListener('afterprint', function() {
                            setTimeout(function() {
                                window.close();
                            }, 1000);
                        });
                    </script>
                </body>
                </html>
            `)}`);

            printWindow.webContents.on('did-finish-load', () => {
                resolve({ success: true });
            });

            // إغلاق النافذة عند الضغط على X
            printWindow.on('closed', () => {
                resolve({ success: true, closed: true });
            });

        } catch (error) {
            console.error('Print setup error:', error);
            resolve({ success: false, error: error.message });
        }
    });
});
