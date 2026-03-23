const supabase = window.supabaseClient;

// ================= SESIÓN =================
async function verificarSesion(){
    const { data: { session } } = await supabase.auth.getSession();

    if(!session){
        window.location.href = "../index.html";
    }
}

// ================= INIT =================
document.addEventListener("DOMContentLoaded", async () => {
    await verificarSesion();
    mostrarModulo();

    setTimeout(() => {
        generarNumeroGuia();
        inicializarEventos();
    }, 100);
});

// ================= UTIL =================
function getVal(id){
    let el = document.getElementById(id);
    return el ? el.value || "" : "";
}

// ================= UI =================
function mostrarModulo(){
    document.getElementById("moduloGuias").innerHTML = `
    <div class="contenedor">
    <div class="panel">

    <h2>Número de Guía</h2>
    <input id="numeroGuia" readonly>

    <h2>Remitente</h2>
    <div class="grid">
        <input id="r_nombre" placeholder="Nombre">
        <input id="r_tel" placeholder="Teléfono">
        <input id="r_calle" placeholder="Calle">
        <input id="r_colonia" placeholder="Colonia">
        <input id="r_municipio" placeholder="Municipio">
    </div>

    <h2>Destinatario</h2>
    <div class="grid">
        <input id="d_nombre" placeholder="Nombre">
        <input id="d_tel" placeholder="Teléfono">
        <input id="d_calle" placeholder="Calle">
        <input id="d_colonia" placeholder="Colonia">
        <input id="d_municipio" placeholder="Municipio">
    </div>

    <h2>Envío</h2>
    <div class="grid">
        <input id="peso" placeholder="Peso (kg)">
        <input id="paquetes" placeholder="Paquetes">
        <input id="largo" placeholder="Largo">
        <input id="ancho" placeholder="Ancho">
        <input id="alto" placeholder="Alto">
    </div>

    <div class="resultados">
        <span>Tarifa: <b id="tarifa">0</b></span>
        <span>Excedente: <b id="excedente">0 kg</b></span>
    </div>

    <div class="resultados">
        <span>Peso volumétrico: <b id="volumetrico">0</b></span>
    </div>

    <h2>Pago</h2>
    <div class="grid">
        <input id="total" placeholder="Total">
        <input id="pagado" placeholder="Pagado">
    </div>

    <div class="resultados">
        <span>Restante: <b id="restante">0</b></span>
        <span>Estado: <b id="estadoPago">Pendiente</b></span>
    </div>

    <button onclick="generarPDF()">Generar Guía</button>

    </div>
    </div>
    `;
}

// ================= GUÍA =================
function generarNumeroGuia(){
    let ciudad = getVal("d_municipio") || "XXX";
    let prefijo = ciudad.substring(0,3).toUpperCase();

    let numero = Date.now().toString().slice(-8);

    let guia = prefijo + "-VRP" + numero;

    let el = document.getElementById("numeroGuia");
    if(el) el.value = guia;

    return guia;
}

// ================= CÁLCULOS =================
function calcularPesoVolumetrico(){
    let l = parseFloat(getVal("largo"))||0;
    let a = parseFloat(getVal("ancho"))||0;
    let h = parseFloat(getVal("alto"))||0;

    return (l*a*h)/5000;
}

function calcularTarifa(peso){
    let volumetrico = calcularPesoVolumetrico();
    let pesoFinal = Math.max(peso, volumetrico);

    let tarifa=0, excedente=0;

    if(pesoFinal<=1) tarifa=0;
    else if(pesoFinal<=5) tarifa=1;
    else if(pesoFinal<=10) tarifa=2;
    else if(pesoFinal<=20) tarifa=3;
    else if(pesoFinal<=30) tarifa=4;
    else if(pesoFinal<=40) tarifa=5;
    else if(pesoFinal<=50) tarifa=6;
    else if(pesoFinal<=60) tarifa=7;
    else{
        tarifa=7;
        excedente=pesoFinal-60;
    }

    document.getElementById("tarifa").innerText=tarifa;
    document.getElementById("excedente").innerText=excedente.toFixed(2)+" kg";
    document.getElementById("volumetrico").innerText=volumetrico.toFixed(2);

    return {tarifa,pesoFinal};
}

function calcularPago(){
    let total=parseFloat(getVal("total"))||0;
    let pagado=parseFloat(getVal("pagado"))||0;

    let restante=total-pagado;
    let estado="Pendiente";

    if(restante<=0 && total>0){
        estado="Pagado";
        restante=0;
    }

    document.getElementById("restante").innerText="$"+restante.toFixed(2);
    document.getElementById("estadoPago").innerText=estado;

    return {total,pagado,restante,estado};
}

// ================= EVENTOS =================
function inicializarEventos(){

    ["peso","largo","ancho","alto"].forEach(id=>{
        let el=document.getElementById(id);
        if(el){
            el.addEventListener("input",()=>{
                let peso=parseFloat(getVal("peso"))||0;
                calcularTarifa(peso);
            });
        }
    });

    ["total","pagado"].forEach(id=>{
        let el=document.getElementById(id);
        if(el){
            el.addEventListener("input",calcularPago);
        }
    });
}

// ================= GUARDAR EN SUPABASE =================
async function guardarDatosDB(data){

    const { error } = await supabase
        .from("guias")
        .insert([data]);

    if(error){
        console.error(error);
        alert("Error al guardar");
    }
}

// ================= PDF =================
async function generarPDF(){

    try{

        let guia = generarNumeroGuia();
        let paquetes = parseInt(getVal("paquetes")) || 1;
        let pesoVal = parseFloat(getVal("peso")) || 0;

        let {tarifa, pesoFinal} = calcularTarifa(pesoVal);
        let pago = calcularPago();

        const {jsPDF}=window.jspdf;
        let pdf=new jsPDF({unit:"mm",format:[100,150]});

        pdf.text("Guía: "+guia,5,10);

        pdf.text("Destinatario: "+getVal("d_nombre"),5,20);
        pdf.text("Municipio: "+getVal("d_municipio"),5,25);

        pdf.text("Peso: "+pesoFinal+" kg",5,35);
        pdf.text("Tarifa: "+tarifa,5,40);

        pdf.save("guia_"+guia+".pdf");

        // ===== GUARDAR EN BD =====
        await guardarDatosDB({

            guia,

            r_nombre:getVal("r_nombre"),
            r_tel:getVal("r_tel"),
            r_calle:getVal("r_calle"),
            r_colonia:getVal("r_colonia"),
            r_municipio:getVal("r_municipio"),

            d_nombre:getVal("d_nombre"),
            d_tel:getVal("d_tel"),
            d_calle:getVal("d_calle"),
            d_colonia:getVal("d_colonia"),
            d_municipio:getVal("d_municipio"),

            peso:pesoFinal,
            paquetes,
            tarifa,

            total:pago.total,
            pagado:pago.pagado,
            restante:pago.restante,
            estado:pago.estado,

            fecha:new Date().toLocaleDateString()
        });

        alert("🚀 Guardado en la nube");

    }catch(e){
        console.error(e);
        alert("Error");
    }
}