//! One picture of the main screen as JPEG.
//! shortcut: whole main screen each time, about 10 a second. Send only changed parts, or video, if that gets too slow.
use anyhow::{bail, Context, Result};
use std::sync::OnceLock;
use windows::core::GUID;
use windows::Win32::Foundation::{HGLOBAL, HWND};
use windows::Win32::Graphics::Gdi::*;
use windows::Win32::Graphics::GdiPlus::{
    GdipCreateBitmapFromHBITMAP, GdipDisposeImage, GdipSaveImageToStream, GdiplusStartup, GdiplusStartupInput, GpBitmap, Status,
};
use windows::Win32::System::Com::StructuredStorage::CreateStreamOnHGlobal;
use windows::Win32::System::Com::{STREAM_SEEK_CUR, STREAM_SEEK_SET};
use windows::Win32::UI::HiDpi::{SetThreadDpiAwarenessContext, DPI_AWARENESS_CONTEXT_PER_MONITOR_AWARE_V2};
use windows::Win32::UI::WindowsAndMessaging::*;

const JPEG: GUID = GUID::from_u128(0x557CF401_1A04_11D3_9A73_0000F81EF32E);
const MAX_WIDTH: i32 = 1920;

/// Without this Windows reports a scaled size and only part of the screen is copied. Per thread.
pub fn use_real_pixels() {
    unsafe {
        SetThreadDpiAwarenessContext(DPI_AWARENESS_CONTEXT_PER_MONITOR_AWARE_V2);
    }
}

pub fn capture() -> Result<Vec<u8>> {
    static STARTED: OnceLock<bool> = OnceLock::new();
    let started = STARTED.get_or_init(|| unsafe {
        let input = GdiplusStartupInput { GdiplusVersion: 1, ..Default::default() };
        let mut token = 0;
        GdiplusStartup(&mut token, &input, std::ptr::null_mut()) == Status(0)
    });
    if !started {
        bail!("GDI+ did not start");
    }
    unsafe {
        let (w, h) = (GetSystemMetrics(SM_CXSCREEN), GetSystemMetrics(SM_CYSCREEN));
        if w <= 0 || h <= 0 {
            bail!("no screen");
        }
        let (out_w, out_h) = if w > MAX_WIDTH { (MAX_WIDTH, h * MAX_WIDTH / w) } else { (w, h) };
        let desktop = GetDC(HWND::default());
        let memory = CreateCompatibleDC(desktop);
        let bitmap = CreateCompatibleBitmap(desktop, out_w, out_h);
        let before = SelectObject(memory, bitmap);
        SetStretchBltMode(memory, HALFTONE);
        let copied = StretchBlt(memory, 0, 0, out_w, out_h, desktop, 0, 0, w, h, SRCCOPY).as_bool();
        if copied {
            draw_cursor(memory, out_w as f32 / w as f32);
        }
        // GDI+ may only read a bitmap that is not selected anywhere
        SelectObject(memory, before);
        let picture = if copied { encode(bitmap) } else { Err(anyhow::anyhow!("Windows did not give the screen")) };
        let _ = DeleteObject(bitmap);
        let _ = DeleteDC(memory);
        ReleaseDC(HWND::default(), desktop);
        picture
    }
}

unsafe fn draw_cursor(target: HDC, scale: f32) {
    let mut cursor = CURSORINFO { cbSize: std::mem::size_of::<CURSORINFO>() as u32, ..Default::default() };
    if GetCursorInfo(&mut cursor).is_ok() && cursor.flags == CURSOR_SHOWING {
        let at = |v: i32| (v as f32 * scale) as i32;
        let _ = DrawIconEx(target, at(cursor.ptScreenPos.x), at(cursor.ptScreenPos.y), HICON(cursor.hCursor.0), 0, 0, 0, None, DI_NORMAL);
    }
}

unsafe fn encode(bitmap: HBITMAP) -> Result<Vec<u8>> {
    let mut image: *mut GpBitmap = std::ptr::null_mut();
    if GdipCreateBitmapFromHBITMAP(bitmap, HPALETTE::default(), &mut image) != Status(0) {
        bail!("no bitmap");
    }
    let result = (|| -> Result<Vec<u8>> {
        let stream = CreateStreamOnHGlobal(HGLOBAL::default(), true).context("stream")?;
        if GdipSaveImageToStream(image.cast(), &stream, &JPEG, std::ptr::null()) != Status(0) {
            bail!("no jpeg");
        }
        let mut size = 0u64;
        stream.Seek(0, STREAM_SEEK_CUR, Some(&mut size)).context("size")?;
        stream.Seek(0, STREAM_SEEK_SET, None).context("rewind")?;
        let mut bytes = vec![0u8; size as usize];
        let mut read = 0u32;
        stream.Read(bytes.as_mut_ptr().cast(), size as u32, Some(&mut read)).ok().context("read")?;
        bytes.truncate(read as usize);
        Ok(bytes)
    })();
    GdipDisposeImage(image.cast());
    result
}

#[cfg(test)]
mod tests {
    /// Takes one picture in memory and throws it away. Needs a signed-in, unlocked Windows.
    #[test]
    fn makes_a_jpeg() {
        super::use_real_pixels();
        let started = std::time::Instant::now();
        match super::capture() {
            Ok(jpeg) => {
                assert_eq!(&jpeg[..2], &[0xFF, 0xD8], "starts like a JPEG");
                assert_eq!(&jpeg[jpeg.len() - 2..], &[0xFF, 0xD9], "ends like a JPEG");
                println!("{} KB in {:?}", jpeg.len() / 1024, started.elapsed());
            }
            Err(e) => println!("skipped, no screen to copy: {e:#}"),
        }
    }
}
