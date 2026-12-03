import { BrowserRouter, Navigate, Route, Routes } from "react-router";
import Country from "./pages/Country";
import Homepage from "./pages/Homepage";

function App() {
  return (
    <div>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Homepage />} />
          <Route path="/country/:countryName" element={<Country />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </div>
  );
}

export default App;
