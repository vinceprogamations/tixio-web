"use client";

import { useEffect, useState } from "react";
import { MapContainer, TileLayer, Marker, useMapEvents } from "react-leaflet";
import L from "leaflet";

interface MapPickerProps {
  onLocationSelect: (location: { lat: number; lon: number; address: string }) => void;
}

const defaultPosition = { lat: -14.235, lon: -51.9253 }; // Centro aproximado do Brasil

// Corrige ícone padrão do Leaflet sob Next.js
const markerIcon = L.icon({
  iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
  shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png"
});

function LocationMarker({ onSelect }: { onSelect: (loc: { lat: number; lon: number; address: string }) => void }) {
  const [position, setPosition] = useState<{ lat: number; lon: number } | null>(null);

  useMapEvents({
    click: async (e) => {
      const { lat, lng } = e.latlng;
      setPosition({ lat, lon: lng });

      const res = await fetch(`/api/geocode?lat=${lat}&lon=${lng}`);
      const data = await res.json();
      const address = data?.display_name || data?.[0]?.display_name || "Endereço não encontrado";
      onSelect({ lat, lon: lng, address });
    }
  });

  return position ? <Marker position={[position.lat, position.lon]} icon={markerIcon} /> : null;
}

export default function MapPicker({ onLocationSelect }: MapPickerProps) {
  const [current, setCurrent] = useState<{ lat: number; lon: number; address: string } | null>(null);

  useEffect(() => {
    if (typeof window !== "undefined" && navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          setCurrent({ lat: pos.coords.latitude, lon: pos.coords.longitude, address: "Localização atual" });
        },
        () => {
          // silencioso quando sem permissão
        }
      );
    }
  }, []);

  return (
    <div>
      <MapContainer
        center={current ? [current.lat, current.lon] : [defaultPosition.lat, defaultPosition.lon]}
        zoom={5}
        style={{ height: "400px", width: "100%", borderRadius: "12px" }}
      >
        <TileLayer
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          attribution='&copy; <a href="https://www.openstreetmap.org/">OpenStreetMap</a>'
        />
        <LocationMarker onSelect={(loc) => {
          setCurrent(loc);
          onLocationSelect(loc);
        }} />
      </MapContainer>

      {current && (
        <div className="mt-2 small text-muted">
          <div><strong>Endereço selecionado:</strong> {current.address}</div>
          <div>Lat: {current.lat}, Lon: {current.lon}</div>
        </div>
      )}
    </div>
  );
}


