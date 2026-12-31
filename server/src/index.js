import { app } from "./app.js";

const port = process.env.PORT || 3001;
app.listen(port, () => console.log(`Backend de CCGamingStore escuchando en http://localhost:${port}`));
