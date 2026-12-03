// Configuração do Controle de Inventário.
// "admins": e-mails Google de quem pode fechar inventário, montar escala e publicar comunicados.
window.NC_CONFIG = {
  firebase: {
    apiKey: "AIzaSyAZWljcsozgqT5vYxHnbxRPpZYoqn3GWyI",
    authDomain: "inventario-nc-46116.firebaseapp.com",
    projectId: "inventario-nc-46116",
    storageBucket: "inventario-nc-46116.firebasestorage.app",
    messagingSenderId: "761785879656",
    appId: "1:761785879656:web:5dcd945272bc1385fa7fdd"
  },
  // Avisos com o app fechado: cole aqui a "chave Web Push" (Configurações do projeto > Cloud Messaging).
  // Enquanto estiver vazio, os avisos funcionam só com o app aberto ou minimizado.
  vapidKey: "BL38LT-pQa3-po0DdhM9cvs8WzvuhI1PzZoHc3_AwjEWTNFkbVSzRD7WCkxHoKNrMibEymEBReqDB75TWOwUGRo",
  admins: [
    "naianeandrade1720@gmail.com",
    "carlacastro_empresa@hotmail.com"
  ]
};
