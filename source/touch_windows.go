//go:build windows

package main

import (
	"syscall"
	"time"
	"unsafe"
)

// Reads touchpad fingers from Sony controllers (DS4, DualSense, DualSense Edge) over HID.
// Shared read access, so Steam, DS4Windows and games keep working alongside it.

var (
	modHID      = syscall.NewLazyDLL("hid.dll")
	modSetupAPI = syscall.NewLazyDLL("setupapi.dll")

	pHidD_GetHidGuid    = modHID.NewProc("HidD_GetHidGuid")
	pHidD_GetAttributes = modHID.NewProc("HidD_GetAttributes")
	pHidD_GetFeature    = modHID.NewProc("HidD_GetFeature")

	pSetupDiGetClassDevsW             = modSetupAPI.NewProc("SetupDiGetClassDevsW")
	pSetupDiEnumDeviceInterfaces      = modSetupAPI.NewProc("SetupDiEnumDeviceInterfaces")
	pSetupDiGetDeviceInterfaceDetailW = modSetupAPI.NewProc("SetupDiGetDeviceInterfaceDetailW")
	pSetupDiDestroyDeviceInfoList     = modSetupAPI.NewProc("SetupDiDestroyDeviceInfoList")
)

type winGUID struct {
	Data1 uint32
	Data2 uint16
	Data3 uint16
	Data4 [8]byte
}

type spDeviceInterfaceData struct {
	CbSize   uint32
	Guid     winGUID
	Flags    uint32
	Reserved uintptr
}

type hidAttributes struct {
	Size      uint32
	VendorID  uint16
	ProductID uint16
	Version   uint16
}

type hidDev struct {
	path string
	kind int
}

func listSonyPads() []hidDev {
	if modHID.Load() != nil || modSetupAPI.Load() != nil {
		return nil
	}
	var g winGUID
	pHidD_GetHidGuid.Call(uintptr(unsafe.Pointer(&g)))
	const digcfPresent, digcfDeviceInterface = 0x2, 0x10
	set, _, _ := pSetupDiGetClassDevsW.Call(uintptr(unsafe.Pointer(&g)), 0, 0, digcfPresent|digcfDeviceInterface)
	if set == 0 || set == ^uintptr(0) {
		return nil
	}
	defer pSetupDiDestroyDeviceInfoList.Call(set)
	var out []hidDev
	for i := 0; i < 256; i++ {
		ifd := spDeviceInterfaceData{CbSize: uint32(unsafe.Sizeof(spDeviceInterfaceData{}))}
		r, _, _ := pSetupDiEnumDeviceInterfaces.Call(set, 0, uintptr(unsafe.Pointer(&g)), uintptr(i), uintptr(unsafe.Pointer(&ifd)))
		if r == 0 {
			break
		}
		var need uint32
		pSetupDiGetDeviceInterfaceDetailW.Call(set, uintptr(unsafe.Pointer(&ifd)), 0, 0, uintptr(unsafe.Pointer(&need)), 0)
		if need < 8 || need > 4096 {
			continue
		}
		buf := make([]byte, need)
		*(*uint32)(unsafe.Pointer(&buf[0])) = 8 // cbSize of SP_DEVICE_INTERFACE_DETAIL_DATA_W on 64-bit
		r, _, _ = pSetupDiGetDeviceInterfaceDetailW.Call(set, uintptr(unsafe.Pointer(&ifd)), uintptr(unsafe.Pointer(&buf[0])), uintptr(need), 0, 0)
		if r == 0 {
			continue
		}
		u16 := unsafe.Slice((*uint16)(unsafe.Pointer(&buf[4])), (int(need)-4)/2)
		path := syscall.UTF16ToString(u16)
		h, err := openHID(path, false)
		if err != nil {
			continue
		}
		a := hidAttributes{Size: uint32(unsafe.Sizeof(hidAttributes{}))}
		pHidD_GetAttributes.Call(uintptr(h), uintptr(unsafe.Pointer(&a)))
		syscall.CloseHandle(h)
		if k := sonyKind(a.VendorID, a.ProductID); k != 0 {
			out = append(out, hidDev{path, k})
		}
	}
	return out
}

func openHID(path string, read bool) (syscall.Handle, error) {
	p, err := syscall.UTF16PtrFromString(path)
	if err != nil {
		return 0, err
	}
	access := uint32(0) // attribute query only
	if read {
		access = syscall.GENERIC_READ | syscall.GENERIC_WRITE
	}
	h, err := syscall.CreateFile(p, access, syscall.FILE_SHARE_READ|syscall.FILE_SHARE_WRITE, nil, syscall.OPEN_EXISTING, 0, 0)
	if err != nil && read {
		h, err = syscall.CreateFile(p, syscall.GENERIC_READ, syscall.FILE_SHARE_READ|syscall.FILE_SHARE_WRITE, nil, syscall.OPEN_EXISTING, 0, 0)
	}
	return h, err
}

// Over Bluetooth, DS4 and DualSense first send a short report without touch data.
// Reading a feature report switches them to full reports (the same thing Steam and SDL do).
func requestFullReports(h syscall.Handle, kind int) {
	id := byte(0x05) // DualSense calibration
	if kind == 4 {
		id = 0x02 // DS4 calibration
	}
	buf := make([]byte, 64)
	buf[0] = id
	pHidD_GetFeature.Call(uintptr(h), uintptr(unsafe.Pointer(&buf[0])), uintptr(len(buf)))
}

func readSonyPad(d hidDev, done chan<- string) {
	defer func() { done <- d.path }()
	h, err := openHID(d.path, true)
	if err != nil {
		return
	}
	defer syscall.CloseHandle(h)
	buf := make([]byte, 600)
	asked := false
	for {
		var n uint32
		if err := syscall.ReadFile(h, buf, &n, nil); err != nil || n == 0 {
			return
		}
		tp, ok := parseSony(d.kind, buf[:n])
		if !ok {
			if !asked && buf[0] == 0x01 && n < 30 {
				asked = true
				requestFullReports(h, d.kind)
			}
			continue
		}
		setTouch(Touch{N: 1, P: [2]TouchPad{tp}})
	}
}

// touchLoop keeps one reader per connected Sony pad and re-scans every few seconds.
func touchLoop() {
	open := map[string]bool{}
	done := make(chan string, 8)
	for {
		for _, d := range listSonyPads() {
			if !open[d.path] {
				open[d.path] = true
				go readSonyPad(d, done)
			}
		}
		timeout := time.After(3 * time.Second)
	wait:
		for {
			select {
			case p := <-done:
				delete(open, p)
				if len(open) == 0 {
					setTouch(Touch{})
				}
			case <-timeout:
				break wait
			}
		}
	}
}

func init() { go touchLoop() }
