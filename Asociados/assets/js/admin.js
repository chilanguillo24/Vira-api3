const supabase = window.supabaseClient;

// ================= INIT =================
document.addEventListener("DOMContentLoaded", () => {
    initAdmin();
});

async function initAdmin(){
    await cargarDashboard();
    await cargarFinanzas();
    await cargarCorte();
    await cargarGuias();
}

// ================= VISTAS =================
function mostrarVista(id){
    document.querySelectorAll(".vista").forEach(v=>v.classList.remove("activa"));
    document.getElementById(id).classList.add("activa");
}

// ================= HELPERS DB =================
async function obtenerGuiasDB(){
    const { data, error } = await supabase
        .from("guias")
        .select("*")
        .order("created_at", { ascending: false });

    if(error){
        console.error(error);
        return [];
    }

    return data;
}

async function actualizarGuiaDB(id, cambios){
    const { error } = await supabase
        .from("guias")
        .update(cambios)
        .eq("id", id);

    if(error) console.error(error);
}

async function eliminarGuiaDB(id){
    const { error } = await supabase
        .from("guias")
        .delete()
        .eq("id", id);

    if(error) console.error(error);
}

// ================= DASHBOARD =================
async function cargarDashboard(){
    let lista = await obtenerGuiasDB();

    let ingresos = 0;
    let pendiente = 0;

    lista.forEach(g=>{
        ingresos += Number(g.pagado || 0);
        pendiente += Number(g.restante || 0);
    });

    document.getElementById("totalGuias").innerText = lista.length;
    document.getElementById("ingresos").innerText = "$" + ingresos.toFixed(2);
    document.getElementById("pendiente").innerText = "$" + pendiente.toFixed(2);
}

// ================= FINANZAS =================
async function cargarFinanzas(){
    let lista = await obtenerGuiasDB();
    let cont = document.getElementById("listaFinanzas");

    cont.innerHTML = "";

    lista.forEach(g=>{
        cont.innerHTML += `
        <div class="card-finanza">
            <b>${g.guia}</b><br>
            ${g.d_nombre || ""}<br>

            Total: $${g.total || 0}<br>
            Pagado: $${g.pagado || 0}<br>

            ${
                g.estado === "Pagado"
                ? `<span style="color:green">✔ Pagado</span>`
                : `<button onclick="marcarPagado('${g.id}', ${g.total})">Pagar</button>`
            }
        </div>`;
    });
}

// ================= PAGAR =================
async function marcarPagado(id, total){

    await actualizarGuiaDB(id, {
        pagado: total,
        restante: 0,
        estado: "Pagado"
    });

    initAdmin();
}

// ================= CORTE =================
async function cargarCorte(){
    let hoy = new Date().toLocaleDateString();

    const { data, error } = await supabase
        .from("guias")
        .select("*")
        .eq("fecha", hoy);

    if(error){
        console.error(error);
        return;
    }

    let total=0, pagado=0, pendiente=0;

    data.forEach(g=>{
        total += Number(g.total || 0);
        pagado += Number(g.pagado || 0);
        pendiente += Number(g.restante || 0);
    });

    document.getElementById("totalHoy").innerText="$"+total;
    document.getElementById("pagadoHoy").innerText="$"+pagado;
    document.getElementById("pendienteHoy").innerText="$"+pendiente;
}

// ================= GUIAS =================
async function cargarGuias(){
    let lista = await obtenerGuiasDB();
    let cont = document.getElementById("listaGuias");

    cont.innerHTML = "";

    if(lista.length === 0){
        cont.innerHTML = "<p>No hay guías</p>";
        return;
    }

    lista.forEach(g=>{
        cont.innerHTML += `
        <div class="card-finanza">
            <b>${g.guia}</b><br>
            👤 ${g.d_nombre || ""}<br>
            📍 ${g.d_municipio || ""}<br>

            Estado: <b>${g.estadoEnvio || "Pendiente"}</b>

            <div class="acciones">
                <button onclick="cambiarEstado('${g.id}')">📦</button>
                <button onclick="editarGuiaPro('${g.id}')">✏</button>
                <button onclick="reimprimirGuia('${g.id}')">🖨</button>
                <button onclick="eliminarGuia('${g.id}')">🗑</button>
            </div>
        </div>`;
    });
}

// ================= BUSCAR =================
async function buscarGuias(){
    let texto = document.getElementById("buscador").value.toLowerCase();
    let lista = await obtenerGuiasDB();

    let cont = document.getElementById("listaGuias");
    cont.innerHTML = "";

    lista
    .filter(g =>
        (g.guia || "").toLowerCase().includes(texto) ||
        (g.d_nombre || "").toLowerCase().includes(texto)
    )
    .forEach(g=>{
        cont.innerHTML += `
        <div class="card-finanza">
            <b>${g.guia}</b><br>
            ${g.d_nombre || ""}

            <div class="acciones">
                <button onclick="reimprimirGuia('${g.id}')">🖨</button>
            </div>
        </div>`;
    });
}

// ================= REIMPRIMIR =================
async function reimprimirGuia(id){

    let lista = await obtenerGuiasDB();
    let g = lista.find(x => x.id === id);

    if(!g){
        alert("Guía no encontrada");
        return;
    }

    const { jsPDF } = window.jspdf;

    let pdf = new jsPDF({
        orientation:"portrait",
        unit:"mm",
        format:[100,150]
    });

    let guia = g.guia;
    let paquetes = g.paquetes || 1;

    let servicio = (g.peso || 0) > 10 ? "EXPRESS" : "ECONÓMICO";

    let canvas = document.createElement("canvas");
    JsBarcode(canvas, guia, { format:"CODE128" });
    let codigo = canvas.toDataURL("image/png");

    for(let p=1;p<=paquetes;p++){

        if(p>1) pdf.addPage([100,150]);

        pdf.text(guia,5,20);
        pdf.text(servicio,5,26);

        pdf.text("Dest: " + (g.d_nombre||""),5,40);
        pdf.text("Dir: " + (g.d_municipio||""),5,45);

        pdf.addImage(codigo,"PNG",10,80,60,20);
    }

    pdf.save("guia_"+guia+".pdf");
}

// ================= EDITAR =================
let guiaEditando=null;

async function editarGuiaPro(id){
    let lista = await obtenerGuiasDB();
    let g = lista.find(x => x.id === id);

    guiaEditando = id;

    document.getElementById("edit_nombre").value = g.d_nombre || "";
    document.getElementById("edit_tel").value = g.d_tel || "";
    document.getElementById("edit_destino").value = g.d_municipio || "";
    document.getElementById("edit_total").value = g.total || 0;

    document.getElementById("modalEditar").style.display="flex";
}

async function guardarEdicion(){

    await actualizarGuiaDB(guiaEditando, {
        d_nombre: document.getElementById("edit_nombre").value,
        d_tel: document.getElementById("edit_tel").value,
        d_municipio: document.getElementById("edit_destino").value,
        total: parseFloat(document.getElementById("edit_total").value)
    });

    cerrarModal();
    cargarGuias();
}

// ================= MODAL =================
function cerrarModal(){
    document.getElementById("modalEditar").style.display="none";
}

// ================= OTROS =================
async function eliminarGuia(id){
    if(confirm("¿Eliminar guía?")){
        await eliminarGuiaDB(id);
        initAdmin();
    }
}

async function cambiarEstado(id){

    let lista = await obtenerGuiasDB();
    let g = lista.find(x => x.id === id);

    let estados=["Pendiente","En tránsito","Entregado"];
    let index = estados.indexOf(g.estadoEnvio || "Pendiente");

    let nuevo = estados[(index+1)%3];

    await actualizarGuiaDB(id, {
        estadoEnvio: nuevo
    });

    cargarGuias();
}