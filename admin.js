const supabase = window.supabaseClient;

let listaGlobal = []; // 🔥 equivalente a localStorage

// ================= INIT =================
document.addEventListener("DOMContentLoaded", async () => {
    await initAdmin();
});

async function initAdmin(){
    await cargarDatos(); // 🔥 primero cargamos

    cargarDashboard();
    cargarFinanzas();
    cargarCorte();
    cargarGuias();
}

// ================= DB COMO LOCAL =================
async function cargarDatos(){
    const { data, error } = await supabase
        .from("guias")
        .select("*")
        .order("created_at", { ascending:false });

    if(error){
        console.error(error);
        listaGlobal = [];
        return;
    }

    listaGlobal = data;
}

function obtenerGuias(){
    return listaGlobal;
}

async function guardarGuia(id, cambios){
    await supabase
        .from("guias")
        .update(cambios)
        .eq("id", id);

    await initAdmin();
}

async function eliminarGuiaDB(id){
    await supabase
        .from("guias")
        .delete()
        .eq("id", id);
}

// ================= VISTAS =================
function mostrarVista(id){
    document.querySelectorAll(".vista").forEach(v=>v.classList.remove("activa"));
    document.getElementById(id).classList.add("activa");
}

// ================= DASHBOARD =================
function cargarDashboard(){
    let lista = obtenerGuias();

    let totalIngresos = 0;
    let totalPendiente = 0;

    lista.forEach(g=>{
        totalIngresos += Number(g.pagado || 0);
        totalPendiente += Number(g.restante || 0);
    });

    document.getElementById("totalGuias").innerText = lista.length;
    document.getElementById("ingresos").innerText = "$" + totalIngresos.toFixed(2);
    document.getElementById("pendiente").innerText = "$" + totalPendiente.toFixed(2);
}

// ================= FINANZAS =================
function cargarFinanzas(){
    let lista = obtenerGuias();
    let cont = document.getElementById("listaFinanzas");

    cont.innerHTML = "";

    lista.forEach((g,i)=>{
        cont.innerHTML += `
        <div class="card-finanza">
            <b>${g.guia}</b><br>
            ${g.d_nombre || ""}<br>

            Total: $${g.total || 0}<br>
            Pagado: $${g.pagado || 0}<br>

            ${
                g.estado === "Pagado"
                ? `<span style="color:green">✔ Pagado</span>`
                : `<button onclick="marcarPagado(${i})">Pagar</button>`
            }
        </div>`;
    });
}

// ================= PAGAR =================
async function marcarPagado(i){
    let lista = obtenerGuias();
    let g = lista[i];

    await guardarGuia(g.id,{
        pagado: g.total,
        restante: 0,
        estado: "Pagado"
    });
}

// ================= CORTE =================
function cargarCorte(){
    let lista = obtenerGuias();
    let hoy = new Date().toISOString().split("T")[0];

    let total=0,pagado=0,pendiente=0;

    lista.forEach(g=>{
        if(g.fecha === hoy){
            total += Number(g.total || 0);
            pagado += Number(g.pagado || 0);
            pendiente += Number(g.restante || 0);
        }
    });

    document.getElementById("totalHoy").innerText="$"+total;
    document.getElementById("pagadoHoy").innerText="$"+pagado;
    document.getElementById("pendienteHoy").innerText="$"+pendiente;
}

// ================= GUIAS =================
function cargarGuias(){
    let cont = document.getElementById("listaGuias");
    let lista = obtenerGuias();

    cont.innerHTML = "";

    if(lista.length === 0){
        cont.innerHTML = "<p>No hay guías</p>";
        return;
    }

    lista.forEach((g,i)=>{
        cont.innerHTML += `
        <div class="card-finanza">
            <b>${g.guia}</b><br>
            👤 ${g.d_nombre || ""}<br>
            📍 ${g.d_municipio || ""}<br>

            Estado: <b>${g.estado_envio || "Pendiente"}</b>

            <div class="acciones">
                <button onclick="cambiarEstado(${i})">📦</button>
                <button onclick="editarGuiaPro(${i})">✏</button>
                <button onclick="reimprimirGuia(${i})">🖨</button>
                <button onclick="eliminarGuia(${i})">🗑</button>
            </div>
        </div>`;
    });
}

// ================= BUSCAR =================
function buscarGuias(){
    let texto = document.getElementById("buscador").value.toLowerCase();
    let lista = obtenerGuias();

    let cont = document.getElementById("listaGuias");
    cont.innerHTML = "";

    lista
    .filter(g =>
        (g.guia || "").toLowerCase().includes(texto) ||
        (g.d_nombre || "").toLowerCase().includes(texto)
    )
    .forEach((g,i)=>{
        cont.innerHTML += `
        <div class="card-finanza">
            <b>${g.guia}</b><br>
            ${g.d_nombre || ""}

            <div class="acciones">
                <button onclick="reimprimirGuia(${i})">🖨</button>
            </div>
        </div>`;
    });
}

// ================= ELIMINAR =================
async function eliminarGuia(i){
    let lista = obtenerGuias();
    let g = lista[i];

    if(confirm("¿Eliminar guía?")){
        await eliminarGuiaDB(g.id);
        initAdmin();
    }
}

// ================= ESTADO =================
async function cambiarEstado(i){
    let lista = obtenerGuias();
    let g = lista[i];

    let estados=["Pendiente","En tránsito","Entregado"];
    let index = estados.indexOf(g.estado_envio || "Pendiente");

    let nuevo = estados[(index+1)%3];

    await guardarGuia(g.id,{
        estado_envio: nuevo
    });
}