"use client";

import { useEffect, useRef, useState } from "react";
import "@maptiler/sdk/dist/maptiler-sdk.css";
import * as maptilersdk from '@maptiler/sdk';

interface PredictionFeature {
  type: string;
  properties: {
    year?: number;
    label?: string;
    erosion?: number;
    confidence?: number;
    avg_distance_m?: number;
  };
  geometry: {
    type: string;
    coordinates: [number, number][]; // [lng, lat]
  };
}

interface PredictionMapProps {
  predictions: PredictionFeature[];
}

export default function PredictionMap({ predictions }: PredictionMapProps) {
  const mapContainer = useRef<HTMLDivElement>(null);
  const map = useRef<maptilersdk.Map | null>(null);
  const [minYear, setMinYear] = useState(2035);
  const [maxYear, setMaxYear] = useState(2100);

  useEffect(() => {
    if (map.current) return; // Initialize map only once

    // Configure MapTiler API key
    maptilersdk.config.apiKey = 'xQcqHskLZ7UbcwrXWQh3';

    // Initialize the map centered on Frankston
    map.current = new maptilersdk.Map({
      container: mapContainer.current!,
      style: maptilersdk.MapStyle.SATELLITE, // Use satellite imagery
      center: [145.12, -38.1], // Frankston coordinates [lng, lat]
      zoom: 12,
    });

    // Load the GeoJSON files from the public folder
    map.current.on('load', async () => {
      try {
        // Load shorelines GeoJSON
        const response = await fetch('/frankston_shorelines_annual_2035_2100.geojson');
        const geojsonData = await response.json();

        // Load hotspot points GeoJSON
        const hotspotResponse = await fetch('/frankston_hotspot_points_2035_2100.geojson');
        const hotspotData = await hotspotResponse.json();

        // Add the GeoJSON source
        map.current!.addSource('shorelines', {
          type: 'geojson',
          data: geojsonData,
        });

        // Add a line layer to visualize the shorelines with filter
        map.current!.addLayer({
          id: 'shorelines-layer',
          type: 'line',
          source: 'shorelines',
          paint: {
            'line-color': [
              'interpolate',
              ['linear'],
              ['get', 'year'],
              2035, '#00ff00',  // Green for earlier years
              2050, '#ffff00',  // Yellow for middle years
              2070, '#ff8800',  // Orange
              2100, '#ff0000'   // Red for later years
            ],
            'line-width': 3,
            'line-opacity': 0.8,
          },
          filter: ['all', ['>=', ['get', 'year'], 2035], ['<=', ['get', 'year'], 2100]],
        });

        // Add a symbol layer to display year labels on the shorelines
        map.current!.addLayer({
          id: 'shorelines-labels',
          type: 'symbol',
          source: 'shorelines',
          layout: {
            'text-field': ['get', 'year'],
            'text-font': ['Open Sans Bold', 'Arial Unicode MS Bold'],
            'text-size': 14,
            'symbol-placement': 'line',
            'text-rotation-alignment': 'map',
            'text-pitch-alignment': 'viewport',
            'text-max-angle': 45,
            'text-padding': 2,
          },
          paint: {
            'text-color': '#ffffff',
            'text-halo-color': '#000000',
            'text-halo-width': 2,
            'text-halo-blur': 1,
          },
          filter: ['all', ['>=', ['get', 'year'], 2035], ['<=', ['get', 'year'], 2100]],
        });

        // Add click event to show popup with information
        map.current!.on('click', 'shorelines-layer', (e: any) => {
          if (e.features && e.features.length > 0) {
            const feature = e.features[0];
            const properties = feature.properties;

            const popupContent = `
              <div style="padding: 8px;">
                ${properties.year ? `<p><strong>Year:</strong> ${properties.year}</p>` : ''}
                ${properties.avg_distance_m ? `<p><strong>Avg Distance:</strong> ${properties.avg_distance_m.toFixed(2)} m</p>` : ''}
                ${properties.erosion ? `<p><strong>Erosion:</strong> ${properties.erosion.toFixed(2)}</p>` : ''}
                ${properties.confidence ? `<p><strong>Confidence:</strong> ${properties.confidence.toFixed(1)}%</p>` : ''}
                ${properties.label ? `<p><strong>Label:</strong> ${properties.label}</p>` : ''}
              </div>
            `;

            new maptilersdk.Popup()
              .setLngLat(e.lngLat)
              .setHTML(popupContent)
              .addTo(map.current!);
          }
        });

        // Change cursor on hover
        map.current!.on('mouseenter', 'shorelines-layer', () => {
          map.current!.getCanvas().style.cursor = 'pointer';
        });

        map.current!.on('mouseleave', 'shorelines-layer', () => {
          map.current!.getCanvas().style.cursor = '';
        });

        // Add hotspot points source
        map.current!.addSource('hotspots', {
          type: 'geojson',
          data: hotspotData,
        });

        // Add outer glow/border circle for hotspots
        map.current!.addLayer({
          id: 'hotspots-glow',
          type: 'circle',
          source: 'hotspots',
          paint: {
            'circle-radius': [
              'match',
              ['get', 'severity_score'],
              3, 20,  // Severe - largest
              2, 15,  // Moderate - medium
              12      // Low or default - smallest
            ],
            'circle-color': [
              'match',
              ['get', 'risk_level'],
              'severe', '#9933ff',     // Purple for severe
              'moderate', '#ff1493',   // Pink for moderate
              'low', '#00bfff',        // Blue for low
              '#ffffff'                // White fallback
            ],
            'circle-opacity': 0.3,
            'circle-blur': 0.5,
          },
        });

        // Add main hotspot circle markers
        map.current!.addLayer({
          id: 'hotspots-layer',
          type: 'circle',
          source: 'hotspots',
          paint: {
            'circle-radius': [
              'match',
              ['get', 'severity_score'],
              3, 12,  // Severe - largest
              2, 9,   // Moderate - medium
              6       // Low or default - smallest
            ],
            'circle-color': [
              'match',
              ['get', 'risk_level'],
              'severe', '#9933ff',     // Purple for severe
              'moderate', '#ff1493',   // Pink for moderate
              'low', '#00bfff',        // Blue for low
              '#ffffff'                // White fallback
            ],
            'circle-opacity': 0.85,
            'circle-stroke-width': 2,
            'circle-stroke-color': '#ffffff',
            'circle-stroke-opacity': 1,
          },
        });

        // Add click event for hotspots
        map.current!.on('click', 'hotspots-layer', (e: any) => {
          if (e.features && e.features.length > 0) {
            const feature = e.features[0];
            const properties = feature.properties;

            const riskColor = properties.risk_level === 'severe' ? '#9933ff' :
                             properties.risk_level === 'moderate' ? '#ff1493' : '#00bfff';

            const popupContent = `
              <div style="padding: 12px; min-width: 220px;">
                <div style="display: flex; align-items: center; gap: 8px; margin-bottom: 10px;">
                  <div style="width: 16px; height: 16px; border-radius: 50%; background-color: ${riskColor}; border: 2px solid white; box-shadow: 0 0 8px ${riskColor};"></div>
                  <h4 style="margin: 0; color: ${riskColor}; font-weight: bold; text-transform: uppercase; font-size: 14px;">
                    ${properties.risk_level || 'Unknown'} Risk
                  </h4>
                </div>
                <div style="font-size: 12px; line-height: 1.6;">
                  ${properties.severity_score ? `<p style="margin: 4px 0;"><strong>Severity:</strong> ${properties.severity_score}/3</p>` : ''}
                  ${properties.mean_delta_m ? `<p style="margin: 4px 0;"><strong>Mean Erosion:</strong> ${properties.mean_delta_m.toFixed(2)} m</p>` : ''}
                  ${properties.max_delta_m ? `<p style="margin: 4px 0;"><strong>Max Erosion:</strong> ${properties.max_delta_m.toFixed(2)} m</p>` : ''}
                  ${properties.mean_bearing_deg ? `<p style="margin: 4px 0;"><strong>Direction:</strong> ${properties.mean_bearing_deg.toFixed(1)}°</p>` : ''}
                  ${properties.count_pts ? `<p style="margin: 4px 0;"><strong>Data Points:</strong> ${properties.count_pts}</p>` : ''}
                </div>
              </div>
            `;

            new maptilersdk.Popup()
              .setLngLat(e.lngLat)
              .setHTML(popupContent)
              .addTo(map.current!);
          }
        });

        // Change cursor on hover for hotspots
        map.current!.on('mouseenter', 'hotspots-layer', () => {
          map.current!.getCanvas().style.cursor = 'pointer';
        });

        map.current!.on('mouseleave', 'hotspots-layer', () => {
          map.current!.getCanvas().style.cursor = '';
        });

        // Fit map to the bounds of the GeoJSON data
        const coordinates = geojsonData.features.flatMap((feature: any) =>
          feature.geometry.coordinates
        );

        if (coordinates.length > 0) {
          const bounds = coordinates.reduce(
            (bounds: maptilersdk.LngLatBounds, coord: [number, number]) => {
              return bounds.extend(coord);
            },
            new maptilersdk.LngLatBounds(coordinates[0], coordinates[0])
          );

          map.current!.fitBounds(bounds, {
            padding: 50,
          });
        }
      } catch (error) {
        console.error('Error loading GeoJSON:', error);
      }
    });

    // If predictions prop is provided, use it instead
    if (predictions && predictions.length > 0) {
      map.current.on('load', () => {
        const geojsonData = {
          type: 'FeatureCollection',
          features: predictions,
        };

        map.current!.addSource('predictions', {
          type: 'geojson',
          data: geojsonData as any,
        });

        map.current!.addLayer({
          id: 'predictions-layer',
          type: 'line',
          source: 'predictions',
          paint: {
            'line-color': '#0000ff',
            'line-width': 3,
          },
        });
      });
    }
  }, [predictions]);

  // Update map filters when year range changes
  useEffect(() => {
    if (map.current && map.current.getLayer('shorelines-layer')) {
      map.current.setFilter('shorelines-layer', [
        'all',
        ['>=', ['get', 'year'], minYear],
        ['<=', ['get', 'year'], maxYear],
      ]);
      map.current.setFilter('shorelines-labels', [
        'all',
        ['>=', ['get', 'year'], minYear],
        ['<=', ['get', 'year'], maxYear],
      ]);
    }
  }, [minYear, maxYear]);

  return (
    <div className="h-[600px] w-full relative">
      <div ref={mapContainer} className="h-full w-full rounded-2xl shadow-lg" />

      {/* Year Filter Controls */}
      <div className="absolute top-4 left-4 bg-white/95 backdrop-blur-sm rounded-lg shadow-lg p-4 z-[1000] min-w-[300px]">
        <h3 className="text-sm font-semibold text-gray-800 mb-3">Filter by Year</h3>

        <div className="space-y-4">
          {/* Min Year Slider */}
          <div>
            <label className="text-xs text-gray-600 font-medium mb-1 block">
              From: <span className="text-gray-900 font-bold">{minYear}</span>
            </label>
            <input
              type="range"
              min="2035"
              max={maxYear}
              value={minYear}
              onChange={(e) => setMinYear(Number(e.target.value))}
              className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer accent-green-500"
            />
          </div>

          {/* Max Year Slider */}
          <div>
            <label className="text-xs text-gray-600 font-medium mb-1 block">
              To: <span className="text-gray-900 font-bold">{maxYear}</span>
            </label>
            <input
              type="range"
              min={minYear}
              max="2100"
              value={maxYear}
              onChange={(e) => setMaxYear(Number(e.target.value))}
              className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer accent-red-500"
            />
          </div>

          {/* Reset Button */}
          <button
            onClick={() => {
              setMinYear(2035);
              setMaxYear(2100);
            }}
            className="w-full px-3 py-1.5 text-xs font-medium text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-md transition-colors"
          >
            Reset Filter
          </button>
        </div>

        {/* Shoreline Legend */}
        <div className="mt-4 pt-4 border-t border-gray-200">
          <p className="text-xs text-gray-600 font-medium mb-2">Shoreline Color Scale:</p>
          <div className="flex items-center gap-2 text-xs">
            <div className="flex-1 h-3 rounded" style={{background: 'linear-gradient(to right, #00ff00, #ffff00, #ff8800, #ff0000)'}}></div>
          </div>
          <div className="flex justify-between text-xs text-gray-500 mt-1">
            <span>2035</span>
            <span>2100</span>
          </div>
        </div>

        {/* Hotspot Legend */}
        <div className="mt-4 pt-4 border-t border-gray-200">
          <p className="text-xs text-gray-600 font-medium mb-2">Erosion Hotspots:</p>
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <div style={{
                width: '16px',
                height: '16px',
                borderRadius: '50%',
                backgroundColor: '#9933ff',
                border: '2px solid white',
                boxShadow: '0 0 6px rgba(153, 51, 255, 0.5)'
              }}></div>
              <span className="text-xs text-gray-700">Severe Risk (Score: 3)</span>
            </div>
            <div className="flex items-center gap-2">
              <div style={{
                width: '14px',
                height: '14px',
                borderRadius: '50%',
                backgroundColor: '#ff1493',
                border: '2px solid white',
                boxShadow: '0 0 6px rgba(255, 20, 147, 0.5)'
              }}></div>
              <span className="text-xs text-gray-700">Moderate Risk (Score: 2)</span>
            </div>
            <div className="flex items-center gap-2">
              <div style={{
                width: '12px',
                height: '12px',
                borderRadius: '50%',
                backgroundColor: '#00bfff',
                border: '2px solid white',
                boxShadow: '0 0 6px rgba(0, 191, 255, 0.5)'
              }}></div>
              <span className="text-xs text-gray-700">Low Risk (Score: 1)</span>
            </div>
          </div>
        </div>
      </div>

      {predictions.length === 0 && (
        <div className="absolute inset-0 flex items-center justify-center bg-white/70 z-[9999] rounded-2xl pointer-events-none">
          <p className="text-gray-700 font-medium">Loading coastal shoreline data...</p>
        </div>
      )}
    </div>
  );
}
