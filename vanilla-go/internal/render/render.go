package render

import "error-propagation/vanilla-go/internal/viewmodel"

func Hello(vm viewmodel.Hello) string {
	return vm.Greeting + " " + vm.Name
}
