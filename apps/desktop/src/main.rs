#![windows_subsystem = "windows"]

mod dispatch;

use std::{
    io::{BufRead, BufReader},
    os::windows::process::CommandExt,
    process::{Command, Stdio},
};
use tauri::{Manager, WebviewUrl, WebviewWindowBuilder};

const CREATE_NO_WINDOW: u32 = 0x08000000;

fn main() {
    tauri::Builder::default()
        .setup(|app| {
            let runtime = app.path().resource_dir()?.join("runtime");
            let mut backend = Command::new(runtime.join("node.exe"))
                .arg(runtime.join("server.cjs"))
                .env_remove("NODE_OPTIONS")
                .env_remove("NODE_PATH")
                .creation_flags(CREATE_NO_WINDOW)
                .stdin(Stdio::piped())
                .stdout(Stdio::piped())
                .spawn()?;

            // The server announces its port only after the socket is listening.
            let mut line = String::new();
            BufReader::new(backend.stdout.take().unwrap()).read_line(&mut line)?;
            let port = line.trim().parse::<u16>()?;
            let url = tauri::Url::parse(&format!("http://127.0.0.1:{port}/"))?;
            let origin = url.origin();

            // Closing the parent pipe tells Node to exit, including on abrupt shutdown.
            app.manage(backend);
            WebviewWindowBuilder::new(app, "main", WebviewUrl::External(url))
                .title("Fleet Manager")
                .inner_size(1024.0, 720.0)
                .on_navigation(move |next| next.origin() == origin)
                .on_new_window(|url, _| {
                    dispatch::open(&url);
                    tauri::webview::NewWindowResponse::Deny
                })
                .build()?;
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("Failed to start Fleet Manager");
}
