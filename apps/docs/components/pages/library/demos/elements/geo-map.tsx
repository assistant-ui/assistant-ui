"use client";

import { useState } from "react";
import {
  GeoMap,
  type GeoMapPlace,
  type GeoMapRoute,
} from "@/components/assistant-ui/elements/geo-map";

export const PLACES: readonly GeoMapPlace[] = [
  {
    id: "library",
    lat: 1.2966,
    lng: 103.7764,
    label: "Central Library",
    description: "A calm place to begin.",
  },
  {
    id: "museum",
    lat: 1.2974,
    lng: 103.776,
    label: "University Museum",
    description: "Five minutes across the lawn.",
  },
  {
    id: "garden",
    lat: 1.2955,
    lng: 103.7783,
    label: "Botanic Garden gate",
    description: "The route finishes here.",
  },
];

const ROUTES: readonly GeoMapRoute[] = [
  {
    id: "library-to-museum",
    label: "Library walk",
    points: [
      [1.2966, 103.7764],
      [1.2974, 103.776],
    ],
  },
];

export function GeoMapLive() {
  const [selectedId, setSelectedId] = useState("library");

  return (
    <GeoMap
      places={PLACES.slice(0, 2)}
      routes={ROUTES}
      selectedId={selectedId}
      onSelect={setSelectedId}
      height={116}
    />
  );
}

const noop = () => {};

const LIBRARY: GeoMapPlace = {
  id: "library",
  lat: 1.2966,
  lng: 103.7764,
  label: "Central Library",
  description: "A calm place to begin.",
};

export function GeoMapOnePlace() {
  return (
    <GeoMap
      places={[LIBRARY]}
      selectedId="library"
      onSelect={noop}
      height={170}
    />
  );
}

export function GeoMapEmpty() {
  return <GeoMap places={[]} height={170} />;
}

export function GeoMapBadCoordinates() {
  return (
    <GeoMap
      places={[
        LIBRARY,
        {
          id: "museum",
          lat: 1.2974,
          lng: 103.776,
          label: "University Museum",
          description: "Five minutes across the lawn.",
        },
        {
          id: "garden",
          lat: 103.7783,
          lng: 1.2955,
          label: "Botanic Garden gate",
          description: "Latitude and longitude were swapped upstream.",
        },
      ]}
      selectedId="library"
      onSelect={noop}
      height={170}
    />
  );
}

export function GeoMapLongRoute() {
  return (
    <GeoMap
      places={[
        {
          id: "lisbon",
          lat: 38.7223,
          lng: -9.1393,
          label: "Lisbon, Praça do Comércio waterfront",
          description:
            "Day 1. Pick up the rental car at the Santa Apolónia station lot.",
        },
        {
          id: "porto",
          lat: 41.1579,
          lng: -8.6291,
          label: "Porto, Ribeira district",
          description: "Day 3. Three hours north on the A1.",
        },
        {
          id: "santiago",
          lat: 42.8782,
          lng: -8.5448,
          label: "Santiago de Compostela, Praza do Obradoiro",
          description: "Day 5. Return the car at the airport before 18:00.",
        },
      ]}
      routes={[
        {
          id: "coast",
          label: "Coastal drive",
          points: [
            [38.7223, -9.1393],
            [41.1579, -8.6291],
            [42.8782, -8.5448],
          ],
        },
      ]}
      selectedId="porto"
      onSelect={noop}
      height={220}
    />
  );
}
