//go:build windows

package main

import (
	"fmt"
	"strings"
	"syscall"
	"unsafe"
)

// Names for XInput pads. XInput itself only gives slot numbers, so the app looks at the HID
// devices Windows creates for XInput pads (their path contains "IG_") and reads their names.
// Windows doesn't say which HID device sits in which slot, so a name is only used when it
// can't be wrong: one pad connected, or every connected pad has the same name.

var pHidD_GetProductString = modHID.NewProc("HidD_GetProductString")

var (
	xiNamesFor [4]bool
	xiNames    [4]string
)

func xinputPadName(a hidAttributes, product string) string {
	switch a.VendorID {
	case 0x28DE:
		return "Steam Input controller"
	case 0x045E:
		switch a.ProductID {
		case 0x028E:
			return "Xbox 360 controller"
		case 0x02E3, 0x0B00, 0x0B05, 0x0B22:
			return "Xbox Elite controller"
		case 0x02D1, 0x02DD, 0x02EA, 0x02FD, 0x0B12, 0x0B13, 0x0B20, 0x0B21:
			return "Xbox Wireless controller"
		}
	}
	p := strings.TrimSpace(product)
	if p == "" || strings.Contains(strings.ToLower(p), "hid-compliant") {
		return ""
	}
	return p
}

// listXInputNames returns one name per XInput HID device found ("" when unknown).
func listXInputNames() []string {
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
	var out []string
	for i := 0; i < 256; i++ {
		ifd := spDeviceInterfaceData{CbSize: uint32(unsafe.Sizeof(spDeviceInterfaceData{}))}
		if r, _, _ := pSetupDiEnumDeviceInterfaces.Call(set, 0, uintptr(unsafe.Pointer(&g)), uintptr(i), uintptr(unsafe.Pointer(&ifd))); r == 0 {
			break
		}
		var need uint32
		pSetupDiGetDeviceInterfaceDetailW.Call(set, uintptr(unsafe.Pointer(&ifd)), 0, 0, uintptr(unsafe.Pointer(&need)), 0)
		if need < 8 || need > 4096 {
			continue
		}
		buf := make([]byte, need)
		*(*uint32)(unsafe.Pointer(&buf[0])) = 8
		if r, _, _ := pSetupDiGetDeviceInterfaceDetailW.Call(set, uintptr(unsafe.Pointer(&ifd)), uintptr(unsafe.Pointer(&buf[0])), uintptr(need), 0, 0); r == 0 {
			continue
		}
		path := syscall.UTF16ToString(unsafe.Slice((*uint16)(unsafe.Pointer(&buf[4])), (int(need)-4)/2))
		if !strings.Contains(strings.ToLower(path), "ig_") {
			continue
		}
		h, err := openHID(path, false)
		if err != nil {
			continue
		}
		a := hidAttributes{Size: uint32(unsafe.Sizeof(hidAttributes{}))}
		pHidD_GetAttributes.Call(uintptr(h), uintptr(unsafe.Pointer(&a)))
		var ps [128]uint16
		pHidD_GetProductString.Call(uintptr(h), uintptr(unsafe.Pointer(&ps[0])), uintptr(len(ps)*2))
		syscall.CloseHandle(h)
		out = append(out, xinputPadName(a, syscall.UTF16ToString(ps[:])))
	}
	return out
}

// xinputName gives the display name of XInput slot i. Names are looked up again only
// when the set of connected slots changes.
func xinputName(i int) string {
	if xiNamesFor != connected {
		xiNamesFor = connected
		xiNames = [4]string{}
		n := 0
		for _, c := range connected {
			if c {
				n++
			}
		}
		names := listXInputNames()
		same := len(names) > 0
		for _, s := range names {
			same = same && s != "" && s == names[0]
		}
		if n > 0 && (len(names) == 1 && n == 1 && names[0] != "" || same) {
			for k := range xiNames {
				xiNames[k] = names[0]
			}
		}
	}
	name := xiNames[i]
	if name == "" {
		name = "Xbox-style controller"
	}
	n := 0
	for _, c := range connected {
		if c {
			n++
		}
	}
	if n > 1 {
		name += fmt.Sprintf(" %d", i+1)
	}
	return name
}
