import React from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import Home from './pages/Home.jsx';
import Join from './pages/Join.jsx';
import Trip from './pages/Trip.jsx';
import 'leaflet/dist/leaflet.css';
import './styles.css';

createRoot(document.getElementById('root')).render(
  <BrowserRouter>
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/join/:code" element={<Join />} />
      <Route path="/t/:id/*" element={<Trip />} />
      <Route path="*" element={<Home />} />
    </Routes>
  </BrowserRouter>
);
