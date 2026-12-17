import { LanguageProvider } from "./language";
import Footer from "./Pages/components/Footer/Footer";
import ProfilePage from "./Pages/Auth/ProfilePage";
import { BrowserRouter, Routes, Route } from "react-router-dom";

import Home from "./Pages/home/HomePage";
import ClassesPage from "./Pages/Classes/ClassesPage";
import News from "./Pages/News/News";
import Events from "./Pages/Events/Events&Parties";
import Artist from "./Pages/Artists/Artists";
import Shop from "./Pages/Shop/Shop";
import Students from "./Pages/Students/Students";
import Login from "./Pages/Login&Signup/Login";
import Signup from "./Pages/Login&Signup/Signup";
import HostLayout from "./Pages/components/Host/HostLayout";
function App() {
  return (
    <LanguageProvider>
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/classes" element={<ClassesPage />} />
        <Route path="/news" element={<News />} />
        <Route path="/events" element={<Events />} />
        <Route path="/artists" element={<Artist />} />
        <Route path="/shop" element={<Shop />} />
        <Route path="/students" element={<Students />} />

        <Route path="/profile" element={<ProfilePage />} />
        <Route path="/login" element={<Login />} />
        <Route path="/signup" element={<Signup />} />
        <Route
          path="/host"
          element={
            <HostLayout>
              {(editMode) => <Home editMode={editMode} hostLayout />}
            </HostLayout>
          }
        />
        <Route
          path="/host/students"
          element={
            <HostLayout>
              {(editMode) => <Students editMode={editMode} hostLayout />}
            </HostLayout>
          }
        />
        <Route
          path="/host/classes"
          element={
            <HostLayout>
              {(editMode) => <ClassesPage editMode={editMode} hostLayout />}
            </HostLayout>
          }
        />
        <Route
          path="/host/news"
          element={
            <HostLayout>
              {(editMode) => <News editMode={editMode} hostLayout />}
            </HostLayout>
          }
        />
         <Route
          path="/host/events"
          element={
            <HostLayout>
              {(editMode) => <Events editMode={editMode} hostLayout />}
            </HostLayout>
          }
        />
        <Route
          path="/host/artists"
          element={
            <HostLayout>
              {(editMode) => <Artist editMode={editMode} hostLayout />}
            </HostLayout>
          }
        />
      </Routes>
      <Footer />
    </BrowserRouter>
    </LanguageProvider>
  );
}

export default App;