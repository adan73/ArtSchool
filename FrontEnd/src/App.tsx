import ManageUsers from "./Pages/Auth/ManageUsers";
import { LanguageProvider } from "./LanguageControls";
import GuardedLayout from "./GuardedLayout";
import {AccountLink, HostGate, InfoPage} from "./StudioPages";
import ProfilePage from "./Pages/Auth/ProfilePage";
import { createBrowserRouter, createRoutesFromElements, RouterProvider, Route } from "react-router-dom";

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
const router = createBrowserRouter(createRoutesFromElements(
    <Route element={<GuardedLayout/>}>
        <Route path="/verify" element={<AccountLink reset={false}/>}/>
        <Route path="/reset" element={<AccountLink reset/>}/>
        <Route path="/privacy" element={<InfoPage page="privacy"/>}/>
        <Route path="/terms" element={<InfoPage page="terms"/>}/>
        <Route path="*" element={<InfoPage page="missing"/>}/>
        <Route path="/host/overview" element={<HostGate dashboard/>}/>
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
        <Route element={<HostGate/>}>
        <Route path="/host/users" element={<ManageUsers/>}/>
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
        </Route>
    </Route>
));

export default function App() {
  return <LanguageProvider><RouterProvider router={router}/></LanguageProvider>;
}