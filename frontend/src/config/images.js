
const unsplash = (photoId, width = 1600) =>
  `https://images.unsplash.com/${photoId}?auto=format&fit=crop&w=${width}&q=80`;

export const hotelImages = {
  
  exterior: unsplash("photo-1564501049412-61c2a3083791", 2000),
  
  exteriorAlt: unsplash("photo-1587985064135-0366536eab42", 1800),
  
  courtyard: unsplash("photo-1571896349842-33c89424de2d", 1800),
  
  lobby: unsplash("photo-1551882547-ff40c63fe5fa", 1600),
  
  lobbyAlt: unsplash("photo-1564501049412-61c2a3083791", 1600),
  
  garden: unsplash("photo-1519823551278-64ac92734fb1", 1600),
  
  gardenAlt: unsplash("photo-1585320806297-9794b3e4eeae", 1400),
  
  pool: unsplash("photo-1520250497591-112f2f40a3f4", 1900),
  
  poolAlt: unsplash("photo-1540541338287-41700207dee6", 1600),
  
  poolDetail: unsplash("photo-1584132967334-10e028bd69f7", 1400),
  
  dining: unsplash("photo-1414235077428-338989a2e8c0", 1800),
  
  diningAlt: unsplash("photo-1517248135467-4c7edcad34c4", 1600),
  
  terrace: unsplash("photo-1559339352-11d035aa65de", 1600),
  
  spa: unsplash("photo-1540555700478-4be289fbecef", 1700),
  
  spaAlt: unsplash("photo-1544161515-4ab6ce6db874", 1400),
  
  spaDetail: unsplash("photo-1600334089648-b0d9d3028eb2", 1400),
  
  arrival: unsplash("photo-1542314831-068cd1dbfeeb", 1800),
  
  verandah: unsplash("photo-1560200353-ce0a76b1d438", 1500),
  
  path: unsplash("photo-1445019980597-93fa8acb246c", 1600),
  
  details: unsplash("photo-1559599238-308793637427", 1400),

  
  galleryRoomWide: unsplash("photo-1618773928121-c32242e63f39", 1400),
  
  galleryRoomDetail: unsplash("photo-1582719478250-c89cae4dc85b", 1400),
  
  galleryRoomAtmosphere: unsplash("photo-1590490360182-c33d57733427", 1400),
  
  galleryDiningInterior: unsplash("photo-1517248135467-4c7edcad34c4", 1400),
  
  galleryWellnessActivity: unsplash("photo-1506126613408-eca07ce68773", 1400),
};

export default hotelImages;
