import { Component, OnInit, OnDestroy, AfterViewInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IonContent } from '@ionic/angular/standalone';
import { Geolocation, Position } from '@capacitor/geolocation';
import * as L from 'leaflet';

@Component({
  selector: 'app-home',
  templateUrl: 'home.page.html',
  styleUrls: ['home.page.scss'],
  standalone: true,
  imports: [CommonModule, IonContent]
})
export class HomePage implements OnInit, OnDestroy, AfterViewInit {
  private map!: L.Map;
  private userMarker? : L.CircleMarker;
  private watchId: string | null = null;
  private tileLayer?: L.TileLayer;

  // Tracker state
  public isTracking: boolean = false;
  public lat?: number;
  public lng?: number;
  public speed: number = 0; // km/h
  public accuracy: number = 0; // m
  public altitude: number = 0; // m
  public darkMap: boolean = true; // Dark mode toggle


  constructor() {}

  ngOnInit() {}

  ngAfterViewInit() {
    this.initMap(); 
    this.startTracking();
  }

  ngOnDestroy() {
    this.stopTracking();
  }

  private initMap() {
    // Center initially on coordinates (0, 0)
    this.map = L.map('map', {
      zoomControl: false,
      attributionControl: false
    }).setView([0, 0], 2);
    this.loadTileLayer();
  }

  public toggleMapStyle():void {
    this.darkMap = !this.darkMap;
    this.loadTileLayer();

    setTimeout(() => {
      this.map.invalidateSize();
    }, 200);
  }

  public async toggleTracking() {
    if (this.isTracking) {
      await this.stopTracking();
    } else {
      await this.startTracking();
    }
  }

  private loadTileLayer() {
    if (this.tileLayer) {
      this.tileLayer?.remove();
    }

    const url = this.darkMap
      ? 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png'
      : 'https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png';

    this.tileLayer = L.tileLayer(url, {
      maxZoom: 20
    });

    this.tileLayer.addTo(this.map);
  }

  private async startTracking() {
    try {
      // Request location permissions
      const perm = await Geolocation.requestPermissions();
      if (perm.location !== 'granted') {
        console.error('Location permission was not granted.');
        return;
      }

      this.isTracking = true;

      // Get initial position immediately
      const initialPos = await Geolocation.getCurrentPosition({
        enableHighAccuracy: true
      });
      this.updateLocation(initialPos);

      // Subscribe to real-time streams
      this.watchId = await Geolocation.watchPosition(
        {
          enableHighAccuracy: true,
          timeout: 10000
        },
        (position, err) => {
          if (err) {
            console.error('Error tracking position:', err);
            return;
          }
          if (position) {
            this.updateLocation(position);
          }
        }
      );
    } catch (e) {
      console.error('Failed to initialize GPS tracking:', e);
      this.isTracking = false;
    }
  }

  private async stopTracking() {
    if (this.watchId) {
      await Geolocation.clearWatch({ id: this.watchId });
      this.watchId = null;
    }
    this.isTracking = false;
  }

  private updateLocation(position: Position) {
    this.lat = position.coords.latitude;
    this.lng = position.coords.longitude;
    this.accuracy = position.coords.accuracy;
    this.altitude = position.coords.altitude || 0;
    
    // speed is in m/s, convert to km/h
    this.speed = position.coords.speed ? position.coords.speed * 3.6 : 0;

    const latLng = L.latLng(this.lat, this.lng);

    if (!this.userMarker) {
      // Create user position indicator with a pulsing effect
      this.userMarker = L.circleMarker(latLng, {
        radius: 8,
        fillColor: '#3880ff',
        color: '#ffffff',
        weight: 3,
        opacity: 1,
        fillOpacity: 0.9
      }).addTo(this.map);

      // Center map on first reading
      this.map.setView(latLng, 16);
    } else {
      this.userMarker.setLatLng(latLng);
    }
  }

  public recenterMap() {
    if (this.lat && this.lng) {
      this.map.setView([this.lat, this.lng], this.map.getZoom() || 16);
    }
  }
}