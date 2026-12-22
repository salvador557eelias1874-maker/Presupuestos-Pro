import React, { useState, useEffect } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TextInput,
  TouchableOpacity,
  ScrollView,
  SafeAreaView,
  StatusBar,
  Alert,
  Modal,
  Linking,
  Share,
  Platform,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import * as Application from 'expo-application';
import * as FileSystem from 'expo-file-system';
import { buildQuoteHtml } from './pdfTemplate';

const STORAGE_QUOTES = '@presupuestador_demo_quotes_v1';
const STORAGE_CONFIG = '@presupuestador_demo_config_v1';
const STORAGE_LICENSE = '@presupuestador_demo_license_v1';

const VENDOR_MASTER_PASS = 'EV2026';
const VENDOR_WHATSAPP = '5491166407295';
const MAX_DEMO_QUOTES = 5;

const COLOR_PALETTE = [
  { name: 'Azul Ejecutivo', hex: '#1D4ED8' },
  { name: 'Esmeralda', hex: '#047857' },
  { name: 'Borgoña', hex: '#991B1B' },
  { name: 'Naranja', hex: '#C2410C' },
  { name: 'Violeta', hex: '#6D28D9' },
  { name: 'Grafito', hex: '#111827' },
];

const DEFAULT_CONFIG = {
  businessName: 'MI EMPRENDIMIENTO',
  category: 'Servicios y Trabajos a Medida',
  phone: '',
  address: '',
  accentColor: '#1D4ED8',
  defaultNotes: 'Validez del presupuesto sujeto a confirmación. Seña requerida para congelar precio y reservar fecha.',
};

const computeActivationCode = (deviceCode) => {
  const clean = (deviceCode || '').replace(/[^A-Z0-9]/gi, '').toUpperCase();
  if (!clean) return 'PRE-0000-0000';
  let h1 = 6151;
  let h2 = 2166136261;
  const salted = `EV_PRESUP_${clean}_2026_SALVADOR`;
  for (let i = 0; i < salted.length; i++) {
    const ch = salted.charCodeAt(i);
    h1 = ((h1 << 5) + h1) ^ ch;
    h2 = Math.imul(h2 ^ ch, 16777619);
  }
  const p1 = String(Math.abs(h1) % 10000).padStart(4, '0');
  const p2 = String(Math.abs(h2) % 10000).padStart(4, '0');
  return `PRE-${p1}-${p2}`;
};

const formatMoney = (num) => {
  const n = Math.round(Number(num) || 0);
  return n.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
};

const formatDate = (iso) => {
  const d = new Date(iso);
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
};

export default function App() {
  const [activeTab, setActiveTab] = useState('create');
  const [config, setConfig] = useState(DEFAULT_CONFIG);
  const [quotes, setQuotes] = useState([]);

  const [deviceId, setDeviceId] = useState('LOADING');
  const [totalEmittedEver, setTotalEmittedEver] = useState(0);
  const [isActivated, setIsActivated] = useState(false);
  const [activationInput, setActivationInput] = useState('');

  const [secretTapCount, setSecretTapCount] = useState(0);
  const [vendorModalVisible, setVendorModalVisible] = useState(false);
  const [vendorPassInput, setVendorPassInput] = useState('');
  const [vendorUnlocked, setVendorUnlocked] = useState(false);
  const [targetDeviceInput, setTargetDeviceInput] = useState('');
  const [generatedKeyOutput, setGeneratedKeyOutput] = useState('');

  const [clientName, setClientName] = useState('');
  const [clientPhone, setClientPhone] = useState('');
  const [validDays, setValidDays] = useState('10');
  const [discountInput, setDiscountInput] = useState('');
  const [depositPercentInput, setDepositPercentInput] = useState('50');
  const [notesInput, setNotesInput] = useState('');

  const [items, setItems] = useState([]);
  const [itemDesc, setItemDesc] = useState('');
  const [itemQty, setItemQty] = useState('1');
  const [itemPrice, setItemPrice] = useState('');

  const [selectedQuote, setSelectedQuote] = useState(null);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  const [editBizName, setEditBizName] = useState(DEFAULT_CONFIG.businessName);
  const [editCategory, setEditCategory] = useState(DEFAULT_CONFIG.category);
  const [editPhone, setEditPhone] = useState('');
  const [editAddress, setEditAddress] = useState('');
  const [editColor, setEditColor] = useState(DEFAULT_CONFIG.accentColor);
  const [editDefaultNotes, setEditDefaultNotes] = useState(DEFAULT_CONFIG.defaultNotes);

  useEffect(() => {
    initApp();
  }, []);

  const getHardwareCode = () => {
    try {
      const raw =
        Platform.OS === 'android'
          ? Application.getAndroidId()
          : Application.applicationId || 'IOS-DEV';
      const clean = (raw || 'PR123456').replace(/[^A-Z0-9]/gi, '').toUpperCase();
      const s8 = clean.slice(-8).padStart(8, 'X');
      return `${s8.slice(0, 4)}-${s8.slice(4, 8)}`;
    } catch (e) {
      return 'EV20-PRES';
    }
  };

  const readPersistentTracker = async (devCode) => {
    let highest = 0;
    let act = false;
    try {
      const localLic = await AsyncStorage.getItem(STORAGE_LICENSE);
      if (localLic) {
        const p = JSON.parse(localLic);
        if (p.count > highest) highest = p.count;
        if (p.activated) act = true;
      }
    } catch (e) {}

    try {
      const internalFile = `${FileSystem.documentDirectory}.pr_tracker_${devCode}.json`;
      const info = await FileSystem.getInfoAsync(internalFile);
      if (info.exists) {
        const p = JSON.parse(await FileSystem.readAsStringAsync(internalFile));
        if (p.count > highest) highest = p.count;
        if (p.activated) act = true;
      }
    } catch (e) {}

    try {
      const localLic = await AsyncStorage.getItem(STORAGE_LICENSE);
      const parsedLic = localLic ? JSON.parse(localLic) : {};
      if (parsedLic.safFileUri) {
        const p = JSON.parse(
          await FileSystem.StorageAccessFramework.readAsStringAsync(parsedLic.safFileUri)
        );
        if (p.count > highest) highest = p.count;
        if (p.activated) act = true;
      }
    } catch (e) {}

    return { count: highest, activated: act };
  };

  const writePersistentTracker = async (devCode, newCount, actState, existingSafUri = null) => {
    const payload = JSON.stringify({
      device: devCode,
      count: newCount,
      activated: actState,
      updatedAt: new Date().toISOString(),
    });
    try {
      const prevStr = await AsyncStorage.getItem(STORAGE_LICENSE);
      const prev = prevStr ? JSON.parse(prevStr) : {};
      const safUri = existingSafUri || prev.safFileUri || null;
      await AsyncStorage.setItem(
        STORAGE_LICENSE,
        JSON.stringify({ device: devCode, count: newCount, activated: actState, safFileUri: safUri })
      );
      await FileSystem.writeAsStringAsync(
        `${FileSystem.documentDirectory}.pr_tracker_${devCode}.json`,
        payload
      );
      if (safUri) {
        await FileSystem.StorageAccessFramework.writeAsStringAsync(safUri, payload);
      }
    } catch (e) {}
  };

  const ensureExternalAnchor = async (devCode, currentCount) => {
    if (Platform.OS !== 'android') return;
    try {
      const prevStr = await AsyncStorage.getItem(STORAGE_LICENSE);
      const prev = prevStr ? JSON.parse(prevStr) : {};
      if (prev.safFileUri) return;

      const downloadsUri = FileSystem.StorageAccessFramework.getUriForDirectoryInRoot('Download');
      const perms = await FileSystem.StorageAccessFramework.requestDirectoryPermissionsAsync(downloadsUri);
      if (perms.granted) {
        const fileName = `.presup_lic_${devCode}.dat`;
        const files = await FileSystem.StorageAccessFramework.readDirectoryAsync(perms.directoryUri);
        const existing = files.find((f) => f.includes(`.presup_lic_${devCode}`));
        if (existing) {
          const old = JSON.parse(await FileSystem.StorageAccessFramework.readAsStringAsync(existing));
          const restoredCount = Math.max(currentCount, old.count || 0);
          const restoredAct = Boolean(old.activated);
          setTotalEmittedEver(restoredCount);
          if (restoredAct) setIsActivated(true);
          await writePersistentTracker(devCode, restoredCount, restoredAct, existing);
        } else {
          const uri = await FileSystem.StorageAccessFramework.createFileAsync(
            perms.directoryUri,
            fileName,
            'application/octet-stream'
          );
          await writePersistentTracker(devCode, currentCount, false, uri);
        }
      }
    } catch (e) {}
  };

  const initApp = async () => {
    const devCode = getHardwareCode();
    setDeviceId(devCode);
    try {
      const savedCfg = await AsyncStorage.getItem(STORAGE_CONFIG);
      if (savedCfg) {
        const p = JSON.parse(savedCfg);
        setConfig(p);
        setEditBizName(p.businessName);
        setEditCategory(p.category);
        setEditPhone(p.phone);
        setEditAddress(p.address);
        setEditColor(p.accentColor);
        setEditDefaultNotes(p.defaultNotes);
        setNotesInput(p.defaultNotes);
      } else {
        setNotesInput(DEFAULT_CONFIG.defaultNotes);
      }
      const savedQuotes = await AsyncStorage.getItem(STORAGE_QUOTES);
      let loaded = [];
      if (savedQuotes) {
        loaded = JSON.parse(savedQuotes);
        setQuotes(loaded);
      }
      const tracker = await readPersistentTracker(devCode);
      setTotalEmittedEver(Math.max(tracker.count, loaded.length));
      setIsActivated(tracker.activated);
    } catch (e) {}
  };

  const persistQuotes = async (updated) => {
    setQuotes(updated);
    await AsyncStorage.setItem(STORAGE_QUOTES, JSON.stringify(updated));
  };

  const handleAddItem = () => {
    if (!itemDesc.trim() || !itemPrice.trim()) {
      Alert.alert('Faltan datos', 'Completá la descripción y el precio unitario.');
      return;
    }
    const qty = Math.max(1, parseFloat(itemQty.replace(',', '.')) || 1);
    const price = Math.max(0, parseFloat(itemPrice.replace(',', '.')) || 0);
    setItems([...items, { id: Date.now().toString(), desc: itemDesc.trim(), qty, unitPrice: price }]);
    setItemDesc('');
    setItemQty('1');
    setItemPrice('');
  };

  const handleRemoveItem = (id) => {
    setItems(items.filter((it) => it.id !== id));
  };

  const calcSubtotal = () => items.reduce((acc, it) => acc + it.qty * it.unitPrice, 0);

  const handleGenerateQuote = async () => {
    if (!isActivated && totalEmittedEver >= MAX_DEMO_QUOTES) {
      Alert.alert('Prueba Finalizada', 'Ya generaste los 5 presupuestos de prueba. Activá la app para continuar.');
      return;
    }
    if (items.length === 0) {
      Alert.alert('Sin ítems', 'Agregá al menos un trabajo o producto antes de generar el presupuesto.');
      return;
    }

    if (!isActivated && totalEmittedEver === 0) {
      await ensureExternalAnchor(deviceId, 0);
    }

    const subtotal = calcSubtotal();
    const discount = Math.max(0, parseFloat(discountInput) || 0);
    const total = Math.max(0, subtotal - discount);
    const depPct = Math.min(100, Math.max(0, parseFloat(depositPercentInput) || 0));
    const depositAmount = Math.round((total * depPct) / 100);
    const days = Math.max(1, parseInt(validDays, 10) || 10);
    const now = new Date();
    const expires = new Date(now.getTime() + days * 24 * 60 * 60 * 1000);
    const num = String(totalEmittedEver + 1).padStart(4, '0');

    const newQuote = {
      id: Date.now().toString(),
      number: `P-${num}`,
      clientName: clientName.trim() || 'Consumidor Final / Cliente',
      clientPhone: clientPhone.trim(),
      items,
      subtotal,
      discount,
      total,
      depositPercent: depPct,
      depositAmount,
      validDays: days,
      createdAt: now.toISOString(),
      expiresAt: expires.toISOString(),
      notes: notesInput.trim(),
      status: 'PENDING',
    };

    const updated = [newQuote, ...quotes];
    await persistQuotes(updated);

    const nextCount = totalEmittedEver + 1;
    setTotalEmittedEver(nextCount);
    await writePersistentTracker(deviceId, nextCount, isActivated);

    setClientName('');
    setClientPhone('');
    setDiscountInput('');
    setItems([]);
    setSelectedQuote(newQuote);
  };

  const handleSharePdf = async (quote) => {
    try {
      const html = buildQuoteHtml(quote, config, formatMoney, formatDate);
      const { uri } = await Print.printToFileAsync({ html });
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(uri, {
          mimeType: 'application/pdf',
          dialogTitle: `Presupuesto ${quote.number}`,
        });
      } else {
        await Print.printAsync({ html });
      }
    } catch (e) {
      Alert.alert('Error', 'No se pudo generar el PDF.');
    }
  };

  const handleSendWhatsAppSummary = async (quote) => {
    const itemLines = quote.items
      .map((it) => `• ${it.desc} (x${it.qty}): $${formatMoney(it.qty * it.unitPrice)}`)
      .join('\n');
    const text = [
      `📄 *PRESUPUESTO N° ${quote.number}*`,
      `🏪 *${config.businessName}*`,
      `👤 *Cliente:* ${quote.clientName}`,
      `━━━━━━━━━━━━━━━━━━`,
      itemLines,
      `━━━━━━━━━━━━━━━━━━`,
      quote.discount > 0 ? `🏷️ *Descuento:* -$${formatMoney(quote.discount)}` : null,
      `💰 *TOTAL:* $${formatMoney(quote.total)}`,
      quote.depositPercent > 0
        ? `💵 *Seña (${quote.depositPercent}%):* $${formatMoney(quote.depositAmount)}`
        : null,
      `📅 *Válido hasta:* ${formatDate(quote.expiresAt)}`,
      quote.notes ? `📝 _${quote.notes}_` : null,
    ]
      .filter(Boolean)
      .join('\n');

    const cleanPhone = (quote.clientPhone || '').replace(/\D/g, '');
    const url = cleanPhone
      ? `https://wa.me/${cleanPhone}?text=${encodeURIComponent(text)}`
      : `https://wa.me/?text=${encodeURIComponent(text)}`;
    try {
      await Linking.openURL(url);
    } catch (e) {
      await Share.share({ message: text });
    }
  };

  const handleChangeStatus = async (quoteId, newStatus) => {
    const updated = quotes.map((q) => (q.id === quoteId ? { ...q, status: newStatus } : q));
    await persistQuotes(updated);
    if (selectedQuote && selectedQuote.id === quoteId) {
      setSelectedQuote({ ...selectedQuote, status: newStatus });
    }
  };

  const handleRequestCodeWhatsApp = async () => {
    const msg = encodeURIComponent(
      `Hola! Probé *Presupuestador Pro Demo* y quiero solicitar la activación de la versión completa.\n\n📱 *Mi ID de Equipo es:* ${deviceId}\n🏪 *Negocio:* ${config.businessName}`
    );
    try {
      await Linking.openURL(`https://wa.me/${VENDOR_WHATSAPP}?text=${msg}`);
    } catch (e) {
      Alert.alert('WhatsApp', `Escribinos al 11 6640 7295 con tu ID: ${deviceId}`);
    }
  };

  const handleActivateLicense = async () => {
    if (activationInput.trim().toUpperCase() === computeActivationCode(deviceId)) {
      setIsActivated(true);
      await writePersistentTracker(deviceId, totalEmittedEver, true);
      Alert.alert('¡Licencia Activada!', 'Presupuestador Pro quedó desbloqueado sin límites de por vida.');
    } else {
      Alert.alert('Código Inválido', 'Verificá el código ingresado o contactá a soporte.');
    }
  };

  const handleHeaderSecretTap = () => {
    const next = secretTapCount + 1;
    if (next >= 5) {
      setSecretTapCount(0);
      setVendorPassInput('');
      setVendorUnlocked(false);
      setTargetDeviceInput(deviceId);
      setGeneratedKeyOutput('');
      setVendorModalVisible(true);
    } else {
      setSecretTapCount(next);
    }
  };

  const handleSaveConfig = async () => {
    const newCfg = {
      businessName: editBizName.trim() || 'MI EMPRENDIMIENTO',
      category: editCategory.trim() || 'Servicios Generales',
      phone: editPhone.trim(),
      address: editAddress.trim(),
      accentColor: editColor,
      defaultNotes: editDefaultNotes.trim(),
    };
    setConfig(newCfg);
    setNotesInput(newCfg.defaultNotes);
    await AsyncStorage.setItem(STORAGE_CONFIG, JSON.stringify(newCfg));
    Alert.alert('Guardado', 'Datos del negocio actualizados.');
  };

  const isLockedOut = !isActivated && totalEmittedEver >= MAX_DEMO_QUOTES;
  const totalQuoted = quotes.reduce((acc, q) => acc + q.total, 0);
  const totalApproved = quotes
    .filter((q) => q.status === 'APPROVED' || q.status === 'PAID')
    .reduce((acc, q) => acc + q.total, 0);

  const filteredQuotes = quotes.filter((q) => {
    if (statusFilter !== 'ALL' && q.status !== statusFilter) return false;
    if (!searchQuery.trim()) return true;
    const s = searchQuery.toLowerCase();
    return q.clientName.toLowerCase().includes(s) || q.number.toLowerCase().includes(s);
  });

  const subtotalNow = calcSubtotal();
  const discountNow = Math.max(0, parseFloat(discountInput) || 0);
  const totalNow = Math.max(0, subtotalNow - discountNow);

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="light-content" backgroundColor={config.accentColor} />

      <View style={[styles.topBar, { backgroundColor: config.accentColor }]}>
        <TouchableOpacity activeOpacity={0.9} onPress={handleHeaderSecretTap}>
          <Text style={styles.topBarTitle}>
            PRESUPUESTADOR PRO {!isActivated ? '(DEMO)' : '★'}
          </Text>
          <Text style={styles.topBarSub}>
            {config.businessName} • Aprobado: ${formatMoney(totalApproved)}
          </Text>
        </TouchableOpacity>
        <View style={styles.badge}>
          <Text style={styles.badgeText}>
            {isActivated ? 'FULL' : `${totalEmittedEver}/${MAX_DEMO_QUOTES}`}
          </Text>
        </View>
      </View>

      {!isActivated && (
        <TouchableOpacity
          style={[styles.demoBanner, { backgroundColor: isLockedOut ? '#FEE2E2' : '#FEF3C7' }]}
          onPress={() => setActiveTab('license')}
        >
          <Text style={[styles.demoBannerText, { color: isLockedOut ? '#991B1B' : '#92400E' }]}>
            {isLockedOut
              ? '🔒 Prueba finalizada (5/5). Tocá acá para activar la app.'
              : `⚡ Versión Demo: ${totalEmittedEver} de ${MAX_DEMO_QUOTES} presupuestos • Activar aquí`}
          </Text>
        </TouchableOpacity>
      )}

      <View style={styles.navRow}>
        {[
          { key: 'create', label: '+ Nuevo' },
          { key: 'list', label: `Historial (${quotes.length})` },
          { key: 'settings', label: 'Negocio' },
          { key: 'license', label: isActivated ? '✓ Activa' : '🔑 Activar' },
        ].map((tab) => (
          <TouchableOpacity
            key={tab.key}
            style={[
              styles.navBtn,
              activeTab === tab.key && { borderBottomColor: config.accentColor, borderBottomWidth: 3 },
            ]}
            onPress={() => setActiveTab(tab.key)}
          >
            <Text style={[styles.navBtnText, activeTab === tab.key && { color: '#111827', fontWeight: 'bold' }]}>
              {tab.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {activeTab === 'create' && (
        isLockedOut ? (
          <ScrollView style={styles.content} contentContainerStyle={styles.pad}>
            <View style={styles.cardCenter}>
              <Text style={{ fontSize: 42 }}>🔒</Text>
              <Text style={styles.bigTitle}>Límite de Prueba Alcanzado</Text>
              <Text style={styles.desc}>
                Completaste los {MAX_DEMO_QUOTES} presupuestos de prueba. Solicitá tu código de activación permanente enviando el ID de este equipo:
              </Text>
              <View style={styles.idBox}>
                <Text style={styles.idLabel}>ID DE ESTE EQUIPO</Text>
                <Text style={styles.idVal}>{deviceId}</Text>
              </View>
              <TouchableOpacity
                style={[styles.primaryBtn, { backgroundColor: '#16A34A', width: '100%' }]}
                onPress={handleRequestCodeWhatsApp}
              >
                <Text style={styles.primaryBtnText}>💬 SOLICITAR ACTIVACIÓN</Text>
              </TouchableOpacity>
              <Text style={[styles.label, { alignSelf: 'flex-start', marginTop: 18 }]}>
                ¿Ya tenés tu código? Ingresalo acá:
              </Text>
              <TextInput
                style={[styles.input, { width: '100%', textAlign: 'center', fontWeight: 'bold', letterSpacing: 2 }]}
                placeholder="PRE-XXXX-XXXX"
                autoCapitalize="characters"
                value={activationInput}
                onChangeText={setActivationInput}
              />
              <TouchableOpacity
                style={[styles.primaryBtn, { backgroundColor: '#111827', width: '100%' }]}
                onPress={handleActivateLicense}
              >
                <Text style={styles.primaryBtnText}>DESBLOQUEAR AHORA</Text>
              </TouchableOpacity>
            </View>
          </ScrollView>
        ) : (
          <ScrollView style={styles.content} contentContainerStyle={styles.pad}>
            <Text style={styles.secTitle}>1. Datos del Cliente</Text>
            <TextInput
              style={styles.input}
              placeholder="Nombre del cliente o empresa"
              value={clientName}
              onChangeText={setClientName}
            />
            <View style={styles.row}>
              <TextInput
                style={[styles.input, { flex: 1.4, marginRight: 8, marginTop: 8 }]}
                placeholder="WhatsApp (ej: 54911...)"
                keyboardType="phone-pad"
                value={clientPhone}
                onChangeText={setClientPhone}
              />
              <TextInput
                style={[styles.input, { flex: 1, marginTop: 8 }]}
                placeholder="Validez (días)"
                keyboardType="numeric"
                value={validDays}
                onChangeText={setValidDays}
              />
            </View>

            <Text style={styles.secTitle}>2. Agregar Trabajos / Ítems</Text>
            <TextInput
              style={styles.input}
              placeholder="Descripción (ej: Ploteo vidriera 3x2m)"
              value={itemDesc}
              onChangeText={setItemDesc}
            />
            <View style={styles.row}>
              <TextInput
                style={[styles.input, { flex: 0.8, marginRight: 8, marginTop: 8 }]}
                placeholder="Cant."
                keyboardType="numeric"
                value={itemQty}
                onChangeText={setItemQty}
              />
              <TextInput
                style={[styles.input, { flex: 1.5, marginRight: 8, marginTop: 8 }]}
                placeholder="Precio Unit. ($)"
                keyboardType="numeric"
                value={itemPrice}
                onChangeText={setItemPrice}
              />
              <TouchableOpacity
                style={[styles.addBtn, { backgroundColor: config.accentColor, marginTop: 8 }]}
                onPress={handleAddItem}
              >
                <Text style={styles.addBtnText}>+ Sumar</Text>
              </TouchableOpacity>
            </View>

            {items.map((it) => (
              <View key={it.id} style={styles.itemRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.itemTitle}>{it.desc}</Text>
                  <Text style={styles.itemSub}>
                    {it.qty} x ${formatMoney(it.unitPrice)} = ${formatMoney(it.qty * it.unitPrice)}
                  </Text>
                </View>
                <TouchableOpacity onPress={() => handleRemoveItem(it.id)}>
                  <Text style={{ color: '#DC2626', fontWeight: 'bold', padding: 6 }}>✕</Text>
                </TouchableOpacity>
              </View>
            ))}

            <Text style={styles.secTitle}>3. Cierre y Condiciones</Text>
            <View style={styles.row}>
              <View style={{ flex: 1, marginRight: 8 }}>
                <Text style={styles.label}>Descuento ($)</Text>
                <TextInput
                  style={styles.input}
                  placeholder="0"
                  keyboardType="numeric"
                  value={discountInput}
                  onChangeText={setDiscountInput}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.label}>Seña sugerida (%)</Text>
                <TextInput
                  style={styles.input}
                  placeholder="50"
                  keyboardType="numeric"
                  value={depositPercentInput}
                  onChangeText={setDepositPercentInput}
                />
              </View>
            </View>

            <Text style={styles.label}>Condiciones / Forma de pago</Text>
            <TextInput
              style={[styles.input, { height: 64 }]}
              multiline
              value={notesInput}
              onChangeText={setNotesInput}
            />

            <View style={styles.totalBox}>
              <Text style={styles.totalLabel}>TOTAL DEL PRESUPUESTO</Text>
              <Text style={[styles.totalValue, { color: config.accentColor }]}>
                ${formatMoney(totalNow)}
              </Text>
            </View>

            <TouchableOpacity
              style={[styles.primaryBtn, { backgroundColor: config.accentColor }]}
              onPress={handleGenerateQuote}
            >
              <Text style={styles.primaryBtnText}>
                {isActivated
                  ? 'GENERAR PRESUPUESTO PDF'
                  : `GENERAR PRESUPUESTO (${totalEmittedEver + 1} de ${MAX_DEMO_QUOTES})`}
              </Text>
            </TouchableOpacity>
          </ScrollView>
        )
      )}

      {activeTab === 'list' && (
        <View style={styles.content}>
          <View style={styles.summaryBar}>
            <Text style={styles.summaryText}>
              Cotizado: ${formatMoney(totalQuoted)} • Aprobado: ${formatMoney(totalApproved)}
            </Text>
          </View>
          <View style={styles.searchBox}>
            <TextInput
              style={styles.searchInput}
              placeholder="Buscar cliente o N° de presupuesto..."
              value={searchQuery}
              onChangeText={setSearchQuery}
            />
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 8 }}>
              {[
                { key: 'ALL', label: 'Todos' },
                { key: 'PENDING', label: 'Pendientes' },
                { key: 'APPROVED', label: 'Aprobados' },
                { key: 'PAID', label: 'Cobrados' },
              ].map((f) => (
                <TouchableOpacity
                  key={f.key}
                  style={[
                    styles.chip,
                    statusFilter === f.key && { backgroundColor: config.accentColor, borderColor: config.accentColor },
                  ]}
                  onPress={() => setStatusFilter(f.key)}
                >
                  <Text style={[styles.chipText, statusFilter === f.key && { color: '#FFF', fontWeight: 'bold' }]}>
                    {f.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>

          <ScrollView contentContainerStyle={styles.pad}>
            {filteredQuotes.length === 0 ? (
              <Text style={styles.emptyText}>No hay presupuestos cargados todavía.</Text>
            ) : (
              filteredQuotes.map((q) => {
                const stColor =
                  q.status === 'PAID' ? '#059669' : q.status === 'APPROVED' ? '#2563EB' : '#D97706';
                const stLabel =
                  q.status === 'PAID' ? 'COBRADO' : q.status === 'APPROVED' ? 'APROBADO' : 'PENDIENTE';
                return (
                  <TouchableOpacity key={q.id} style={styles.quoteCard} onPress={() => setSelectedQuote(q)}>
                    <View style={styles.rowBetween}>
                      <Text style={styles.quoteNum}>{q.number}</Text>
                      <View style={[styles.statusPill, { backgroundColor: stColor }]}>
                        <Text style={styles.statusPillText}>{stLabel}</Text>
                      </View>
                    </View>
                    <Text style={styles.quoteTotal}>${formatMoney(q.total)}</Text>
                    <Text style={styles.quoteClient}>{q.clientName}</Text>
                    <Text style={styles.quoteDate}>
                      {formatDate(q.createdAt)} • {q.items.length} ítem(s)
                    </Text>
                  </TouchableOpacity>
                );
              })
            )}
          </ScrollView>
        </View>
      )}

      {activeTab === 'settings' && (
        <ScrollView style={styles.content} contentContainerStyle={styles.pad}>
          <Text style={styles.secTitle}>Identidad de tu Negocio</Text>
          <Text style={styles.label}>Nombre Comercial</Text>
          <TextInput style={styles.input} value={editBizName} onChangeText={setEditBizName} />
          <Text style={styles.label}>Rubro / Actividad</Text>
          <TextInput style={styles.input} value={editCategory} onChangeText={setEditCategory} />
          <Text style={styles.label}>Teléfono / WhatsApp</Text>
          <TextInput style={styles.input} value={editPhone} onChangeText={setEditPhone} keyboardType="phone-pad" />
          <Text style={styles.label}>Dirección o Localidad</Text>
          <TextInput style={styles.input} value={editAddress} onChangeText={setEditAddress} />

          <Text style={styles.secTitle}>Color Institucional</Text>
          <View style={styles.rowWrap}>
            {COLOR_PALETTE.map((c) => (
              <TouchableOpacity
                key={c.hex}
                style={[styles.dot, { backgroundColor: c.hex }, editColor === c.hex && styles.dotSel]}
                onPress={() => setEditColor(c.hex)}
              />
            ))}
          </View>

          <Text style={styles.label}>Condiciones predeterminadas en el PDF</Text>
          <TextInput
            style={[styles.input, { height: 70 }]}
            multiline
            value={editDefaultNotes}
            onChangeText={setEditDefaultNotes}
          />

          <TouchableOpacity
            style={[styles.primaryBtn, { backgroundColor: config.accentColor }]}
            onPress={handleSaveConfig}
          >
            <Text style={styles.primaryBtnText}>GUARDAR CONFIGURACIÓN</Text>
          </TouchableOpacity>
        </ScrollView>
      )}

      {activeTab === 'license' && (
        <ScrollView style={styles.content} contentContainerStyle={styles.pad}>
          <View style={styles.cardCenter}>
            <Text style={{ fontSize: 42 }}>{isActivated ? '✅' : '🔑'}</Text>
            <Text style={styles.bigTitle}>
              {isActivated ? 'Licencia Completa Activa' : 'Activación de Licencia Full'}
            </Text>
            <Text style={styles.desc}>
              {isActivated
                ? 'Este equipo cuenta con licencia permanente sin límite de presupuestos.'
                : `Estado actual: ${totalEmittedEver} de ${MAX_DEMO_QUOTES} presupuestos de prueba utilizados.`}
            </Text>
            <View style={styles.idBox}>
              <Text style={styles.idLabel}>ID ÚNICO DE ESTE EQUIPO</Text>
              <Text style={styles.idVal}>{deviceId}</Text>
            </View>
            {!isActivated && (
              <>
                <TouchableOpacity
                  style={[styles.primaryBtn, { backgroundColor: '#16A34A', width: '100%' }]}
                  onPress={handleRequestCodeWhatsApp}
                >
                  <Text style={styles.primaryBtnText}>💬 SOLICITAR ACTIVACIÓN</Text>
                </TouchableOpacity>
                <Text style={[styles.label, { alignSelf: 'flex-start', marginTop: 18 }]}>
                  Ingresar Código de Activación:
                </Text>
                <TextInput
                  style={[styles.input, { width: '100%', textAlign: 'center', fontWeight: 'bold', letterSpacing: 2 }]}
                  placeholder="PRE-XXXX-XXXX"
                  autoCapitalize="characters"
                  value={activationInput}
                  onChangeText={setActivationInput}
                />
                <TouchableOpacity
                  style={[styles.primaryBtn, { backgroundColor: '#111827', width: '100%' }]}
                  onPress={handleActivateLicense}
                >
                  <Text style={styles.primaryBtnText}>ACTIVAR PRESUPUESTADOR PRO</Text>
                </TouchableOpacity>
              </>
            )}
          </View>
        </ScrollView>
      )}

      <Modal visible={!!selectedQuote} animationType="slide" transparent>
        <View style={styles.overlay}>
          <View style={styles.modalBox}>
            {selectedQuote && (
              <ScrollView>
                <Text style={styles.bigTitle}>Presupuesto {selectedQuote.number}</Text>
                <Text style={styles.desc}>Cliente: {selectedQuote.clientName}</Text>
                <View style={styles.totalBox}>
                  <Text style={styles.totalLabel}>IMPORTE TOTAL</Text>
                  <Text style={[styles.totalValue, { color: config.accentColor }]}>
                    ${formatMoney(selectedQuote.total)}
                  </Text>
                  {selectedQuote.depositPercent > 0 && (
                    <Text style={{ fontSize: 12, color: '#4B5563', marginTop: 4 }}>
                      Seña ({selectedQuote.depositPercent}%): ${formatMoney(selectedQuote.depositAmount)}
                    </Text>
                  )}
                </View>

                <View style={styles.row}>
                  <TouchableOpacity
                    style={[styles.actBtn, { backgroundColor: '#DC2626' }]}
                    onPress={() => handleSharePdf(selectedQuote)}
                  >
                    <Text style={styles.actBtnText}>📄 Enviar PDF</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.actBtn, { backgroundColor: '#16A34A' }]}
                    onPress={() => handleSendWhatsAppSummary(selectedQuote)}
                  >
                    <Text style={styles.actBtnText}>💬 WhatsApp Texto</Text>
                  </TouchableOpacity>
                </View>

                <Text style={[styles.label, { marginTop: 14 }]}>Cambiar estado del trabajo:</Text>
                <View style={styles.row}>
                  <TouchableOpacity
                    style={[styles.actBtn, { backgroundColor: '#D97706' }]}
                    onPress={() => handleChangeStatus(selectedQuote.id, 'PENDING')}
                  >
                    <Text style={styles.actBtnText}>Pendiente</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.actBtn, { backgroundColor: '#2563EB' }]}
                    onPress={() => handleChangeStatus(selectedQuote.id, 'APPROVED')}
                  >
                    <Text style={styles.actBtnText}>Aprobado</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.actBtn, { backgroundColor: '#059669' }]}
                    onPress={() => handleChangeStatus(selectedQuote.id, 'PAID')}
                  >
                    <Text style={styles.actBtnText}>Cobrado</Text>
                  </TouchableOpacity>
                </View>

                <TouchableOpacity style={styles.closeBtn} onPress={() => setSelectedQuote(null)}>
                  <Text style={styles.closeBtnText}>Cerrar</Text>
                </TouchableOpacity>
              </ScrollView>
            )}
          </View>
        </View>
      </Modal>

      <Modal visible={vendorModalVisible} animationType="fade" transparent>
        <View style={styles.overlay}>
          <View style={styles.modalBox}>
            <Text style={styles.bigTitle}>🔐 Generador Licencias (EV)</Text>
            {!vendorUnlocked ? (
              <>
                <Text style={styles.desc}>Ingresá tu Clave Maestra:</Text>
                <TextInput
                  style={[styles.input, { textAlign: 'center', fontSize: 20, letterSpacing: 6 }]}
                  secureTextEntry
                  autoCapitalize="characters"
                  value={vendorPassInput}
                  onChangeText={setVendorPassInput}
                />
                <View style={styles.row}>
                  <TouchableOpacity
                    style={[styles.actBtn, { backgroundColor: '#6B7280' }]}
                    onPress={() => setVendorModalVisible(false)}
                  >
                    <Text style={styles.actBtnText}>Cerrar</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.actBtn, { backgroundColor: '#111827' }]}
                    onPress={() => {
                      if (vendorPassInput.trim().toUpperCase() === VENDOR_MASTER_PASS) {
                        setVendorUnlocked(true);
                        setGeneratedKeyOutput(computeActivationCode(targetDeviceInput || deviceId));
                      } else {
                        Alert.alert('Error', 'Clave maestra incorrecta.');
                      }
                    }}
                  >
                    <Text style={styles.actBtnText}>Entrar</Text>
                  </TouchableOpacity>
                </View>
              </>
            ) : (
              <>
                <Text style={styles.desc}>Pegá el ID de Equipo del cliente:</Text>
                <TextInput
                  style={[styles.input, { textAlign: 'center', fontWeight: 'bold', letterSpacing: 2 }]}
                  autoCapitalize="characters"
                  value={targetDeviceInput}
                  onChangeText={(t) => {
                    setTargetDeviceInput(t);
                    setGeneratedKeyOutput(computeActivationCode(t));
                  }}
                />
                <View style={styles.idBox}>
                  <Text style={styles.idLabel}>CÓDIGO DE ACTIVACIÓN</Text>
                  <Text style={[styles.idVal, { color: '#059669' }]}>{generatedKeyOutput}</Text>
                </View>
                <View style={styles.row}>
                  <TouchableOpacity
                    style={[styles.actBtn, { backgroundColor: '#16A34A' }]}
                    onPress={() =>
                      Share.share({
                        message: `¡Gracias por adquirir *Presupuestador Pro*! 🎉\n\nTu Código de Activación para el equipo *${targetDeviceInput.toUpperCase()}* es:\n\n🔑 *${generatedKeyOutput}*\n\nIngresalo en la pestaña *Activar* de la app.`,
                      })
                    }
                  >
                    <Text style={styles.actBtnText}>Enviar Clave</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.actBtn, { backgroundColor: '#111827' }]}
                    onPress={() => setVendorModalVisible(false)}
                  >
                    <Text style={styles.actBtnText}>Listo</Text>
                  </TouchableOpacity>
                </View>
              </>
            )}
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#F3F4F6' },
  topBar: { paddingHorizontal: 18, paddingVertical: 14, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  topBarTitle: { fontSize: 16, fontWeight: 'bold', color: '#FFFFFF', letterSpacing: 0.8 },
  topBarSub: { fontSize: 12, color: '#E5E7EB', marginTop: 2 },
  badge: { backgroundColor: 'rgba(0,0,0,0.2)', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8 },
  badgeText: { color: '#FFFFFF', fontWeight: 'bold', fontSize: 13 },
  demoBanner: { paddingVertical: 7, paddingHorizontal: 12, alignItems: 'center', borderBottomWidth: 1, borderBottomColor: '#E5E7EB' },
  demoBannerText: { fontSize: 12, fontWeight: 'bold' },
  navRow: { flexDirection: 'row', backgroundColor: '#FFFFFF', borderBottomWidth: 1, borderBottomColor: '#E5E7EB' },
  navBtn: { flex: 1, paddingVertical: 12, alignItems: 'center' },
  navBtnText: { fontSize: 13, color: '#4B5563' },
  content: { flex: 1 },
  pad: { padding: 16, paddingBottom: 110 },
  secTitle: { fontSize: 15, fontWeight: 'bold', color: '#111827', marginTop: 14, marginBottom: 8 },
  label: { fontSize: 12, fontWeight: '600', color: '#374151', marginBottom: 4, marginTop: 8 },
  input: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#D1D5DB', borderRadius: 8, paddingHorizontal: 12, paddingVertical: 10, fontSize: 15, color: '#111827' },
  row: { flexDirection: 'row', alignItems: 'center', marginTop: 8 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  rowWrap: { flexDirection: 'row', flexWrap: 'wrap', marginVertical: 6 },
  addBtn: { paddingHorizontal: 14, paddingVertical: 12, borderRadius: 8, justifyContent: 'center' },
  addBtnText: { color: '#FFFFFF', fontWeight: 'bold', fontSize: 14 },
  itemRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFFFFF', padding: 10, borderRadius: 8, marginTop: 8, borderWidth: 1, borderColor: '#E5E7EB' },
  itemTitle: { fontSize: 14, fontWeight: 'bold', color: '#111827' },
  itemSub: { fontSize: 12, color: '#4B5563', marginTop: 2 },
  totalBox: { backgroundColor: '#FFFFFF', borderRadius: 10, padding: 14, alignItems: 'center', marginTop: 16, borderWidth: 1.5, borderColor: '#D1D5DB' },
  totalLabel: { fontSize: 11, fontWeight: 'bold', color: '#6B7280', letterSpacing: 1 },
  totalValue: { fontSize: 28, fontWeight: 'bold', marginTop: 4 },
  primaryBtn: { marginTop: 18, paddingVertical: 15, borderRadius: 10, alignItems: 'center' },
  primaryBtnText: { color: '#FFFFFF', fontWeight: 'bold', fontSize: 15 },
  cardCenter: { backgroundColor: '#FFFFFF', borderRadius: 14, padding: 20, alignItems: 'center', borderWidth: 1, borderColor: '#E5E7EB' },
  bigTitle: { fontSize: 19, fontWeight: 'bold', color: '#111827', textAlign: 'center', marginVertical: 6 },
  desc: { fontSize: 14, color: '#4B5563', textAlign: 'center', lineHeight: 20, marginBottom: 8 },
  idBox: { backgroundColor: '#F3F4F6', borderWidth: 1.5, borderColor: '#D1D5DB', borderStyle: 'dashed', borderRadius: 10, padding: 12, alignItems: 'center', width: '100%', marginVertical: 8 },
  idLabel: { fontSize: 11, fontWeight: 'bold', color: '#6B7280', letterSpacing: 1 },
  idVal: { fontSize: 22, fontWeight: 'bold', color: '#1D4ED8', letterSpacing: 2, marginTop: 4 },
  summaryBar: { backgroundColor: '#111827', paddingVertical: 8, paddingHorizontal: 14 },
  summaryText: { color: '#F9FAFB', fontSize: 12, fontWeight: 'bold', textAlign: 'center' },
  searchBox: { backgroundColor: '#FFFFFF', padding: 12, borderBottomWidth: 1, borderBottomColor: '#E5E7EB' },
  searchInput: { backgroundColor: '#F3F4F6', borderRadius: 8, paddingHorizontal: 12, paddingVertical: 8, fontSize: 14 },
  chip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 16, borderWidth: 1, borderColor: '#D1D5DB', marginRight: 8 },
  chipText: { fontSize: 12, color: '#374151' },
  emptyText: { textAlign: 'center', color: '#6B7280', marginTop: 40 },
  quoteCard: { backgroundColor: '#FFFFFF', borderRadius: 10, padding: 14, marginBottom: 10, borderWidth: 1, borderColor: '#E5E7EB' },
  quoteNum: { fontSize: 14, fontWeight: 'bold', color: '#111827' },
  statusPill: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  statusPillText: { color: '#FFFFFF', fontSize: 10, fontWeight: 'bold' },
  quoteTotal: { fontSize: 22, fontWeight: 'bold', color: '#111827', marginVertical: 4 },
  quoteClient: { fontSize: 14, color: '#374151' },
  quoteDate: { fontSize: 12, color: '#6B7280', marginTop: 2 },
  dot: { width: 38, height: 38, borderRadius: 19, marginRight: 12, marginBottom: 8 },
  dotSel: { borderWidth: 3.5, borderColor: '#111827' },
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.65)', justifyContent: 'center', padding: 16 },
  modalBox: { backgroundColor: '#FFFFFF', borderRadius: 14, padding: 18, maxHeight: '90%' },
  actBtn: { flex: 1, paddingVertical: 12, borderRadius: 8, alignItems: 'center', marginHorizontal: 4 },
  actBtnText: { color: '#FFFFFF', fontWeight: 'bold', fontSize: 13 },
  closeBtn: { marginTop: 16, paddingVertical: 12, alignItems: 'center', borderTopWidth: 1, borderTopColor: '#E5E7EB' },
  closeBtnText: { color: '#4B5563', fontWeight: 'bold' },
});
