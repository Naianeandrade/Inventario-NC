// Configuração do Controle de Inventário.
// Administradores fixos: não ficam mais aqui (este arquivo é público). Ficam em admins/{e-mail} no Firestore,
// criados pelo console do Firebase (ver LEIA-ME.txt, "Administradores fixos").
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
  vapidKey: "BL38LT-pQa3-po0DdhM9cvs8WzvuhI1PzZoHc3_AwjEWTNFkbVSzRD7WCkxHoKNrMibEymEBReqDB75TWOwUGRo"
};
