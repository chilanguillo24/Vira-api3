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
    document.getElementById("moduloGuias").innerHTML = `...`; // 👈 tu HTML igual (no lo cambio)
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

    const { data: { user } } = await supabase.auth.getUser();

    if(!user){
        alert("Sesión no válida");
        return;
    }

    data.user_id = user.id; // 🔥 CLAVE

    const { error } = await supabase
        .from("guias")
        .insert([data]);

    if(error){
        console.error(error);
        alert("Error al guardar: " + error.message);
    }
}

// ================= PDF =================
async function generarPDF(){

    try{

        // ================= USER =================
        const { data: { user } } = await supabase.auth.getUser();

        if(!user){
            alert("Sesión expirada");
            return;
        }

        // ================= DATOS =================
        let guia = generarNumeroGuia();
        let paquetes = parseInt(getVal("paquetes")) || 1;
        let pesoVal = parseFloat(getVal("peso")) || 0;

        let {tarifa, pesoFinal} = calcularTarifa(pesoVal);
        let pago = calcularPago();

        const {jsPDF}=window.jspdf;

        let pdf=new jsPDF({
            orientation:"portrait",
            unit:"mm",
            format:[100,150]
        });

        // ================= CODIGO =================
        let codigo=generarCodigoBarras(guia);

        let qrImg="";
        try{
            let qrCanvas=document.createElement("canvas");
            await QRCode.toCanvas(qrCanvas,guia);
            qrImg=qrCanvas.toDataURL("image/png");
        }catch(e){}

        let servicio = pesoFinal > 10 ? "EXPRESS" : "ECONÓMICO";
        let origen = getVal("r_municipio") || "ORIGEN";
        let destino = getVal("d_municipio") || "DESTINO";

        // ================= ETIQUETAS =================
        for(let i=1;i<=paquetes;i++){

            if(i>1) pdf.addPage([100,150]);

            pdf.setFillColor(0,140,80);
            pdf.rect(0,0,100,12,"F");

            pdf.setTextColor(255,255,255);
            pdf.setFontSize(10);
            pdf.text("VIRA LOGISTICS",5,8);

            pdf.setTextColor(0,0,0);

            pdf.setFontSize(13);
            pdf.text(guia,5,20);

            pdf.setFontSize(8);
            pdf.text(i+"/"+paquetes,80,20);

            pdf.text(servicio,5,26);
            pdf.text(origen+" → "+destino,5,30);

            // DESTINATARIO
            pdf.rect(5,32,90,32);
            pdf.setFontSize(9);
            pdf.text("DESTINATARIO",7,37);

            pdf.setFontSize(8);
            pdf.text("Nombre: " + getVal("d_nombre"),7,42);
            pdf.text("Tel: " + getVal("d_tel"),7,46);
            pdf.text(getVal("d_calle") + ", " + getVal("d_colonia"),7,50);
            pdf.text(getVal("d_municipio"),7,54);

            // REMITENTE
            pdf.rect(5,66,90,32);
            pdf.setFontSize(9);
            pdf.text("REMITENTE",7,71);

            pdf.setFontSize(8);
            pdf.text("Nombre: " + getVal("r_nombre"),7,76);
            pdf.text("Tel: " + getVal("r_tel"),7,80);
            pdf.text(getVal("r_calle") + ", " + getVal("r_colonia"),7,84);
            pdf.text(getVal("r_municipio"),7,88);

            pdf.rect(5,86,90,16,"F");
            pdf.text("Peso: "+pesoFinal+" kg",7,95);
            pdf.text("Tarifa: "+tarifa,60,95);

            pdf.rect(5,106,90,34);
            pdf.addImage(codigo,"PNG",8,110,60,18);

            if(qrImg){
                pdf.addImage(qrImg,"PNG",70,110,20,20);
            }
        }

        // ================= CARTAPORTE =================
        pdf.addPage([100,150]);

        pdf.setFillColor(0,140,80);
        pdf.rect(0,0,100,12,"F");

        pdf.setTextColor(255,255,255);
        pdf.setFontSize(10);
        pdf.text("CARTAPORTE - VIRA LOGISTICS",5,8);

        pdf.setTextColor(0,0,0);

        pdf.setFontSize(12);
        pdf.text("Guía: " + guia, 5, 18);

        // REMITENTE
        pdf.rect(5,22,90,28);
        pdf.text("REMITENTE",7,27);

        pdf.setFontSize(8);
        pdf.text("Nombre: " + getVal("r_nombre"), 7, 32);
        pdf.text("Tel: " + getVal("r_tel"), 7, 36);
        pdf.text("Dirección: " + getVal("r_calle") + ", " + getVal("r_colonia"), 7, 40);
        pdf.text("Municipio: " + getVal("r_municipio"), 7, 44);

        // DESTINATARIO
        pdf.rect(5,52,90,28);
        pdf.setFontSize(9);
        pdf.text("DESTINATARIO",7,57);

        pdf.setFontSize(8);
        pdf.text("Nombre: " + getVal("d_nombre"), 7, 62);
        pdf.text("Tel: " + getVal("d_tel"), 7, 66);
        pdf.text("Dirección: " + getVal("d_calle") + ", " + getVal("d_colonia"), 7, 70);
        pdf.text("Municipio: " + getVal("d_municipio"), 7, 74);

        // ENVÍO
        pdf.rect(5,82,90,22);
        pdf.text("ENVÍO",7,87);

        pdf.setFontSize(8);
        pdf.text("Peso final: " + pesoFinal + " kg", 7, 92);
        pdf.text("Paquetes: " + paquetes, 7, 96);
        pdf.text("Tarifa: " + tarifa, 50, 96);
        pdf.text("Servicio: " + servicio, 50, 92);

        // PAGO
        pdf.rect(5,106,90,18);
        pdf.text("PAGO",7,111);

        pdf.setFontSize(8);
        pdf.text("Total: $" + pago.total, 7, 116);
        pdf.text("Pagado: $" + pago.pagado, 50, 116);
        pdf.text("Restante: $" + pago.restante, 7, 120);
        pdf.text("Estado: " + pago.estado, 50, 120);

        // FIRMA
        pdf.rect(5,126,90,18);
        pdf.text("FIRMA DEL REMITENTE", 7, 131);

        pdf.line(20,142,80,142);
        pdf.setFontSize(7);
        pdf.text(getVal("r_nombre"), 30, 146);

        // ================= GUARDAR PDF =================
        pdf.save("guia_"+guia+".pdf");

        // ================= GUARDAR EN BD =================
        const { error } = await supabase
            .from("guias")
            .insert([{

                user_id: user.id, // 🔥 CLAVE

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
                estado_envio:"Pendiente",

                fecha:new Date().toISOString().split("T")[0]
            }]);

        if(error){
            console.error(error);
            alert("Error al guardar: " + error.message);
            return;
        }

        alert("🚀 Guía creada y guardada en la nube");

    }catch(e){
        console.error(e);
        alert("Error general");
    }
}