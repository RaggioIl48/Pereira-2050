#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use tauri::{AppHandle, State, WebviewUrl, WebviewWindowBuilder};
use tauri_plugin_opener::OpenerExt;

const CREDITOS: &str = "https://www.openstreetmap.org/copyright";

struct Comprobacion(bool);

#[tauri::command]
fn resultado_prueba(
    app: AppHandle,
    comprobacion: State<'_, Comprobacion>,
    error: Option<String>,
) -> Result<(), String> {
    if !comprobacion.0 {
        return Err("La comprobación no está activa".to_string());
    }
    if let Some(error) = error {
        eprintln!("{error}");
        app.exit(1);
    } else {
        println!("Mapa nativo verificado: carga local, ajustes y descarga de sectores");
        app.exit(42);
    }
    Ok(())
}

fn main() {
    let comprobar = std::env::args_os().any(|arg| arg == "--comprobar");
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .manage(Comprobacion(comprobar))
        .invoke_handler(tauri::generate_handler![resultado_prueba])
        .setup(move |app| {
            let handle = app.handle().clone();
            let mut ventana =
                WebviewWindowBuilder::new(app, "principal", WebviewUrl::App("index.html".into()))
                    .title("Pereira 2050 · Plaza de Bolívar")
                    .inner_size(1160.0, 800.0)
                    .min_inner_size(640.0, 520.0)
                    .on_navigation(move |url| {
                        if url.as_str() == CREDITOS {
                            let _ = handle.opener().open_url(CREDITOS, None::<&str>);
                            return false;
                        }
                        matches!(
                            (url.scheme(), url.host_str()),
                            ("tauri", Some("localhost"))
                                | ("http" | "https", Some("tauri.localhost"))
                        )
                    });
            if comprobar {
                ventana = ventana.initialization_script(include_str!("comprobar.js"));
            }
            ventana.build()?;
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("No se pudo iniciar Pereira 2050");
}
