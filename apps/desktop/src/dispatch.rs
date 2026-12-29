use std::ptr::null;
use windows_sys::{
    core::w,
    Win32::UI::{Shell::ShellExecuteW, WindowsAndMessaging::SW_SHOWNORMAL},
};

pub fn open(url: &tauri::Url) {
    let target = url.as_str();
    if !target.starts_with("https://dispatch.simbrief.com/options/custom?")
        && !matches!(
            target,
            "https://github.com/iv230/FleetManager"
                | "https://github.com/iv230/FleetManager/issues/new"
        )
    {
        return;
    }

    let target: Vec<u16> = url.as_str().encode_utf16().chain([0]).collect();

    // SAFETY: Both strings are NUL-terminated and live throughout the call.
    // The URL goes directly to the system browser without a command interpreter.
    let result = unsafe {
        ShellExecuteW(
            std::ptr::null_mut(),
            w!("open"),
            target.as_ptr(),
            null(),
            null(),
            SW_SHOWNORMAL,
        )
    };
    if result as isize <= 32 {
        eprintln!("Could not open the external link in the default browser");
    }
}
